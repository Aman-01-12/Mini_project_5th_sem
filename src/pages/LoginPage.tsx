import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function LoginPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'teacher' | 'student'>('student');
  const [rollNum, setRollNum] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // Enforce email domain and role-specific formats
      const domain = '@smvdu.ac.in';
      if (!email.toLowerCase().endsWith(domain)) {
        throw new Error(`Email must be a ${domain} address`);
      }

      // student: pattern like 23bcs012@smvdu.ac.in (two digits, letters, digits)
      const studentEmailRegex = /^[0-9]{2}[a-z]{3}[0-9]{3}@smvdu\.ac\.in$/i;
      // teacher: pattern like aman.verma@smvdu.ac.in (firstname.lastname)
      const teacherEmailRegex = /^[a-z]+\.[a-z]+@smvdu\.ac\.in$/i;

      if (isLogin) {
        // On sign-in allow either student or teacher pattern (must match one)
        if (!studentEmailRegex.test(email) && !teacherEmailRegex.test(email)) {
          throw new Error('Email format not recognised. Use student (e.g. 23bcs012@smvdu.ac.in) or teacher (e.g. aman.verma@smvdu.ac.in) format');
        }
        await signIn(email, password);
      } else {
        // Sign-up: role-specific checks
        if (role === 'student') {
          if (!rollNum || !rollNum.trim()) {
            throw new Error('Roll number is required for student signups');
          }
          const rollRegex = /^[A-Za-z0-9-]{3,20}$/;
          if (!rollRegex.test(rollNum)) {
            throw new Error('Roll number must be 3-20 characters and contain only letters, numbers or hyphens');
          }

          if (!studentEmailRegex.test(email)) {
            throw new Error('Student email must be like 23bcs012@smvdu.ac.in');
          }
        } else {
          if (!teacherEmailRegex.test(email)) {
            throw new Error('Teacher email must be like aman.verma@smvdu.ac.in');
          }
        }

        await signUp(email, password, fullName, role, role === 'student' ? rollNum.trim() : undefined);
      }

      navigate('/');
    } catch (err: any) {
      setError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-500 to-primary-700">
      <div className="bg-white rounded-lg shadow-xl p-8 w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">QuizGo</h1>
          <p className="text-gray-600 mt-2">
            {isLogin ? 'Sign in to your account' : 'Create a new account'}
          </p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isLogin && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                required
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              required
              minLength={6}
            />
          </div>

          {!isLogin && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                I am a
              </label>
              <div className="flex gap-4">
                <label className="flex items-center">
                  <input
                    type="radio"
                    value="teacher"
                    checked={role === 'teacher'}
                    onChange={(e) => setRole(e.target.value as 'teacher' | 'student')}
                    className="mr-2"
                  />
                  Teacher
                </label>
                <label className="flex items-center">
                  <input
                    type="radio"
                    value="student"
                    checked={role === 'student'}
                    onChange={(e) => setRole(e.target.value as 'teacher' | 'student')}
                    className="mr-2"
                  />
                  Student
                </label>
              </div>
            </div>
          )}

          {!isLogin && role === 'student' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Roll Number</label>
              <input
                type="text"
                value={rollNum}
                onChange={(e) => setRollNum(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-primary-600 text-white py-2 px-4 rounded-md hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? 'Please wait...' : isLogin ? 'Sign In' : 'Sign Up'}
          </button>
        </form>

        <div className="mt-6 text-center">
          <button
            onClick={() => {
              setIsLogin(!isLogin);
              setError('');
            }}
            className="text-primary-600 hover:text-primary-700 text-sm"
          >
            {isLogin ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
          </button>
        </div>
      </div>
    </div>
  );
}
