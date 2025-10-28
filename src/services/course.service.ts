import { supabase } from './supabase';
import type { Course, Enrollment } from '../types';

export const courseService = {
  async createCourse(course: Omit<Course, 'id' | 'created_at' | 'updated_at'>) {
    const { data, error } = await supabase
      .from('courses')
      .insert(course)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async getCoursesByTeacher(teacherId: string): Promise<Course[]> {
    const { data, error } = await supabase
      .from('courses')
      .select('*')
      .eq('teacher_id', teacherId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  async getCoursesByStudent(studentId: string): Promise<Course[]> {
    const { data, error } = await supabase
      .from('enrollments')
      .select('course:courses(*)')
      .eq('student_id', studentId);

    if (error) throw error;
    return data?.map(e => e.course).filter(Boolean) || [];
  },

  async getCourse(courseId: string): Promise<Course | null> {
    const { data, error } = await supabase
      .from('courses')
      .select('*')
      .eq('id', courseId)
      .single();

    if (error) throw error;
    return data;
  },

  async updateCourse(courseId: string, updates: Partial<Course>) {
    const { data, error } = await supabase
      .from('courses')
      .update(updates)
      .eq('id', courseId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async deleteCourse(courseId: string) {
    const { error } = await supabase
      .from('courses')
      .delete()
      .eq('id', courseId);

    if (error) throw error;
  },

  async enrollStudent(courseCode: string, studentId: string) {
    const { data: course, error: courseError } = await supabase
      .from('courses')
      .select('id')
      .eq('course_code', courseCode)
      .single();

    if (courseError) throw courseError;
    if (!course) throw new Error('Course not found');

    const { data, error } = await supabase
      .from('enrollments')
      .insert({
        course_id: course.id,
        student_id: studentId,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async getEnrollments(courseId: string): Promise<Enrollment[]> {
    const { data, error } = await supabase
      .from('enrollments')
      .select('*')
      .eq('course_id', courseId);

    if (error) throw error;
    return data || [];
  },
};
