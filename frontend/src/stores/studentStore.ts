import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface Student {
  id: string;
  name: string;
  email?: string;
  preferred_language: string;
  proficiency_level: string;
  current_topic?: string;
  topics_mastered: string[];
  weak_topics: string[];
  total_study_time_minutes: number;
}

interface Session {
  id: string;
  student_id: string;
  started_at: string;
}

interface StudentStore {
  student: Student | null;
  session: Session | null;
  isLoading: boolean;
  isInitialized: boolean;
  
  setStudent: (student: Student | null) => void;
  setSession: (session: Session | null) => void;
  setLoading: (loading: boolean) => void;
  setInitialized: (initialized: boolean) => void;
  loadFromStorage: () => Promise<void>;
  saveToStorage: () => Promise<void>;
  clearAll: () => Promise<void>;
}

export const useStudentStore = create<StudentStore>((set, get) => ({
  student: null,
  session: null,
  isLoading: false,
  isInitialized: false,
  
  setStudent: (student) => {
    set({ student });
    get().saveToStorage();
  },
  
  setSession: (session) => {
    set({ session });
  },
  
  setLoading: (isLoading) => set({ isLoading }),
  
  setInitialized: (isInitialized) => set({ isInitialized }),
  
  loadFromStorage: async () => {
    try {
      const studentData = await AsyncStorage.getItem('ami_student');
      if (studentData) {
        set({ student: JSON.parse(studentData) });
      }
    } catch (error) {
      console.error('Error loading from storage:', error);
    } finally {
      set({ isInitialized: true });
    }
  },
  
  saveToStorage: async () => {
    try {
      const { student } = get();
      if (student) {
        await AsyncStorage.setItem('ami_student', JSON.stringify(student));
      }
    } catch (error) {
      console.error('Error saving to storage:', error);
    }
  },
  
  clearAll: async () => {
    try {
      await AsyncStorage.removeItem('ami_student');
      set({ student: null, session: null });
    } catch (error) {
      console.error('Error clearing storage:', error);
    }
  },
}));
