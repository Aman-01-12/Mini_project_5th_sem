// Supabase Edge Function: ai-insights
// Proxies quiz summary to an AI provider (OpenRouter) and returns AI insights securely
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

serve(async (req) => {
  // CORS handling - allow local dev and deployed origins
  const CORS_HEADERS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    // Allow the Authorization header and supabase apikey header used by the frontend
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey',
  };

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method Not Allowed' }), { status: 405, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
  }

  let summary;
  try {
    const body = await req.json();
    summary = body.summary;
    if (!summary) throw new Error('Missing summary');
  } catch (e) {
    return new Response(JSON.stringify({ error: 'Invalid JSON or missing summary' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
  }


  // Compose prompt
  const prompt = `You are an education assistant. Given the following quiz summary JSON, provide a concise (max 300 words) set of insights:\n\n- key weaknesses (topics or question types students struggled with),\n- suggested teaching interventions or activities,\n- recommended next topics or course-level actions for the teacher.\n\nRespond with short bullet points and a one-line action plan.\n\nSummary JSON:\n${JSON.stringify(summary, null, 2)}`;

  // OpenRouter configuration: read API key and model from environment
  const OPENROUTER_API_KEY = Deno.env.get('OPENROUTER_API_KEY');
  // Default to the user's selected model (can be overridden via OPENROUTER_MODEL secret)
  const model = Deno.env.get('OPENROUTER_MODEL') || 'qwen/qwen-2.5-72b-instruct';
  const temperature = Number(Deno.env.get('OPENROUTER_TEMPERATURE') || 0.2);
  const maxOutputTokens = Number(Deno.env.get('OPENROUTER_MAX_TOKENS') || 800);
  const enableReasoning = (Deno.env.get('OPENROUTER_REASONING') || '').toLowerCase() === 'true';

  try {
    if (!OPENROUTER_API_KEY) {
      return new Response(JSON.stringify({ error: 'OpenRouter API key not configured' }), { status: 500, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
    }

    // Allow overriding the OpenRouter base URL via env for debugging; default to canonical host
    const baseUrl = Deno.env.get('OPENROUTER_URL') || 'https://openrouter.ai/api/v1';
    const url = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;
    console.log('Calling OpenRouter URL:', url);
    const body: any = {
      model,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature,
      max_tokens: maxOutputTokens,
    };

    if (enableReasoning) {
      body.reasoning = { enabled: true };
    }

    const aiRes = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
      },
      body: JSON.stringify(body),
    });

    const resContentType = aiRes.headers.get('content-type') || '';
    // If the provider returned a non-OK status, capture the text and return a helpful error.
    if (!aiRes.ok) {
      const txt = await aiRes.text();
      console.error('OpenRouter non-OK response', aiRes.status, aiRes.statusText, 'content-type:', resContentType, 'body-start:', txt?.slice?.(0,1000));
      // Detect common OpenRouter policy error and return actionable guidance
      let action: string | undefined;
      try {
        const parsed = JSON.parse(txt);
        const serverMsg = parsed?.error?.message || parsed?.message || '';
        if (typeof serverMsg === 'string' && serverMsg.includes('No endpoints found matching')) {
          action = 'OpenRouter rejected this model due to your account/data policy. Visit https://openrouter.ai/settings/privacy to enable the Free model publication or choose a different model compatible with your account.';
        }
      } catch (_) {
        // not JSON - fall through to string check
      }
      if (!action && typeof txt === 'string' && txt.includes('No endpoints found matching')) {
        action = 'OpenRouter rejected this model due to your account/data policy. Visit https://openrouter.ai/settings/privacy to enable the Free model publication or choose a different model compatible with your account.';
      }
      const errorPayload: any = { error: 'OpenRouter API error', status: aiRes.status, statusText: aiRes.statusText, body: txt?.slice?.(0,1000) };
      if (action) errorPayload.action = action;
      return new Response(JSON.stringify(errorPayload), { status: 502, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
    }

    // If the response is not JSON (HTML or other), capture the body and return an informative error
    if (!resContentType.includes('application/json')) {
      const txt = await aiRes.text();
      console.error('OpenRouter returned non-JSON body', 'status:', aiRes.status, 'content-type:', resContentType, 'body-start:', txt?.slice?.(0,1000));
      return new Response(JSON.stringify({ error: 'OpenRouter returned non-JSON response', status: aiRes.status, contentType: resContentType, body: txt?.slice?.(0,1000) }), { status: 502, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
    }

    const data = await aiRes.json();
    // Extract OpenRouter / OpenAI-style responses in a few possible shapes.
    let insights = '';
    try {
      // 1) OpenAI/OpenRouter 'choices' structure: choices[0].message.content
      if (data?.choices && Array.isArray(data.choices) && data.choices.length > 0) {
        const message = data.choices[0].message;
        if (typeof message === 'string') {
          insights = message;
        } else if (message?.content) {
          if (typeof message.content === 'string') {
            insights = message.content;
          } else if (Array.isArray(message.content)) {
            insights = message.content.map((c: any) => (typeof c === 'string' ? c : c.text || JSON.stringify(c))).join('');
          } else if (typeof message.content === 'object' && message.content?.text) {
            insights = message.content.text;
          }
        }
      }

      // 2) Older OpenRouter-style 'candidates' structure
      if (!insights && Array.isArray(data?.candidates) && data.candidates.length > 0) {
        const c0 = data.candidates[0];
        if (typeof c0.output === 'string') insights = c0.output;
        else if (typeof c0.content === 'string') insights = c0.content;
        else if (Array.isArray(c0.content) && c0.content[0]?.text) insights = c0.content[0].text;
      }

      // 3) Another fallback shape: output[0].content[0].text
      if (!insights && data?.output && Array.isArray(data.output) && data.output[0]?.content) {
        const cont = data.output[0].content;
        if (typeof cont === 'string') insights = cont;
        else if (Array.isArray(cont) && cont[0]?.text) insights = cont[0].text;
      }
    } catch (err) {
      console.error('Error parsing AI response:', err);
    }

    if (!insights) insights = JSON.stringify(data);
    return new Response(JSON.stringify({ insights }), {
      status: 200,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('AI fetch error:', e);
    const msg = typeof e === 'string' ? e : e?.message || String(e);
    return new Response(JSON.stringify({ error: 'Failed to fetch AI provider', message: msg }), { status: 500, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
  }
});
