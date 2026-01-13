import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useStudentStore } from '../../src/stores/studentStore';
import { getStudentProgress } from '../../src/services/api';

export default function HomeScreen() {
  const router = useRouter();
  const { student, isInitialized, loadFromStorage } = useStudentStore();
  const [progress, setProgress] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadFromStorage();
  }, []);

  useEffect(() => {
    if (isInitialized && student) {
      fetchProgress();
    } else if (isInitialized) {
      setIsLoading(false);
    }
  }, [isInitialized, student]);

  const fetchProgress = async () => {
    if (!student) return;
    try {
      const data = await getStudentProgress(student.id);
      setProgress(data);
    } catch (error) {
      console.error('Error fetching progress:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchProgress();
    setRefreshing(false);
  };

  if (!isInitialized || isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6366F1" />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  if (!student) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.welcomeContainer}>
          <View style={styles.welcomeIcon}>
            <Ionicons name="school" size={64} color="#6366F1" />
          </View>
          <Text style={styles.welcomeTitle}>Welcome to Ami</Text>
          <Text style={styles.welcomeSubtitle}>
            Your personal AI Python teacher who teaches, listens, and adapts to you
          </Text>
          <TouchableOpacity
            style={styles.getStartedButton}
            onPress={() => router.push('/onboarding')}
          >
            <Text style={styles.getStartedText}>Get Started</Text>
            <Ionicons name="arrow-forward" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Hello, {student.name}!</Text>
            <Text style={styles.subGreeting}>Ready to learn Python today?</Text>
          </View>
          <View style={styles.levelBadge}>
            <Ionicons name="star" size={16} color="#F59E0B" />
            <Text style={styles.levelText}>
              {student.proficiency_level?.charAt(0).toUpperCase() +
                student.proficiency_level?.slice(1) || 'Beginner'}
            </Text>
          </View>
        </View>

        {/* Quick Stats */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Ionicons name="time" size={24} color="#6366F1" />
            <Text style={styles.statValue}>
              {progress?.total_study_time_minutes || 0}
            </Text>
            <Text style={styles.statLabel}>Minutes Learned</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="book" size={24} color="#10B981" />
            <Text style={styles.statValue}>
              {progress?.total_sessions || 0}
            </Text>
            <Text style={styles.statLabel}>Sessions</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="trophy" size={24} color="#F59E0B" />
            <Text style={styles.statValue}>
              {progress?.topics_mastered?.length || 0}
            </Text>
            <Text style={styles.statLabel}>Topics Mastered</Text>
          </View>
        </View>

        {/* Start Learning Button */}
        <TouchableOpacity
          style={styles.startLearningCard}
          onPress={() => router.push('/(tabs)/learn')}
        >
          <View style={styles.startLearningContent}>
            <View style={styles.startLearningIcon}>
              <Ionicons name="play" size={32} color="#fff" />
            </View>
            <View style={styles.startLearningText}>
              <Text style={styles.startLearningTitle}>Continue Learning</Text>
              <Text style={styles.startLearningSubtitle}>
                {student.current_topic || 'Start your Python journey'}
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={24} color="#6366F1" />
        </TouchableOpacity>

        {/* Topics Progress */}
        {progress?.topics_mastered && progress.topics_mastered.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Topics Mastered</Text>
            <View style={styles.topicsGrid}>
              {progress.topics_mastered.map((topic: string, index: number) => (
                <View key={index} style={styles.topicBadge}>
                  <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                  <Text style={styles.topicText}>{topic}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Weak Topics */}
        {progress?.weak_topics && progress.weak_topics.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Areas to Improve</Text>
            <View style={styles.topicsGrid}>
              {progress.weak_topics.map((topic: string, index: number) => (
                <View key={index} style={[styles.topicBadge, styles.weakTopicBadge]}>
                  <Ionicons name="fitness" size={16} color="#EF4444" />
                  <Text style={[styles.topicText, styles.weakTopicText]}>{topic}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Daily Tip */}
        <View style={styles.tipCard}>
          <Ionicons name="bulb" size={24} color="#F59E0B" />
          <View style={styles.tipContent}>
            <Text style={styles.tipTitle}>Daily Python Tip</Text>
            <Text style={styles.tipText}>
              Use list comprehensions for cleaner code: [x*2 for x in range(10)]
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#6B7280',
  },
  welcomeContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  welcomeIcon: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  welcomeTitle: {
    fontSize: 32,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 12,
  },
  welcomeSubtitle: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
    paddingHorizontal: 20,
  },
  getStartedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#6366F1',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    gap: 8,
  },
  getStartedText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 100,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 24,
  },
  greeting: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1F2937',
  },
  subGreeting: {
    fontSize: 16,
    color: '#6B7280',
    marginTop: 4,
  },
  levelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
  },
  levelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F59E0B',
  },
  statsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
    textAlign: 'center',
  },
  startLearningCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 16,
    marginBottom: 24,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 4,
  },
  startLearningContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  startLearningIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#6366F1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  startLearningText: {
    gap: 4,
  },
  startLearningTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
  },
  startLearningSubtitle: {
    fontSize: 14,
    color: '#6B7280',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 12,
  },
  topicsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  topicBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  topicText: {
    fontSize: 14,
    color: '#059669',
    fontWeight: '500',
  },
  weakTopicBadge: {
    backgroundColor: '#FEE2E2',
  },
  weakTopicText: {
    color: '#DC2626',
  },
  tipCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFBEB',
    padding: 16,
    borderRadius: 16,
    gap: 12,
    alignItems: 'flex-start',
  },
  tipContent: {
    flex: 1,
  },
  tipTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#92400E',
    marginBottom: 4,
  },
  tipText: {
    fontSize: 14,
    color: '#B45309',
    lineHeight: 20,
  },
});
