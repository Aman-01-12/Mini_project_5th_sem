import { apiFetch } from './api';
import type { Course, Enrollment } from '../types';

export const courseService = {
  async createCourse(course: Omit<Course, 'id' | 'created_at' | 'updated_at'>) {
    return apiFetch<Course>('/api/courses', {
      method: 'POST',
      body: JSON.stringify(course),
    });
  },

  async getCoursesByTeacher(_teacherId: string): Promise<Course[]> {
    // teacherId is implicit from the JWT token on the server side
    return apiFetch<Course[]>('/api/courses/teacher');
  },

  async getCoursesByStudent(_studentId: string): Promise<Course[]> {
    return apiFetch<Course[]>('/api/courses/student');
  },

  async getCourse(courseId: string): Promise<Course | null> {
    try {
      return await apiFetch<Course>(`/api/courses/${courseId}`);
    } catch {
      return null;
    }
  },

  async updateCourse(courseId: string, updates: Partial<Course>) {
    return apiFetch<Course>(`/api/courses/${courseId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  },

  async deleteCourse(courseId: string) {
    return apiFetch(`/api/courses/${courseId}`, { method: 'DELETE' });
  },

  async enrollStudent(courseCode: string, _studentId: string) {
    return apiFetch('/api/courses/enroll', {
      method: 'POST',
      body: JSON.stringify({ course_code: courseCode }),
    });
  },

  async getEnrollments(courseId: string): Promise<Enrollment[]> {
    return apiFetch<Enrollment[]>(`/api/courses/${courseId}/enrollments`);
  },
};
