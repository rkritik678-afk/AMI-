import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useStudentStore } from '../src/stores/studentStore';
import { createStudent } from '../src/services/api';

const LEVELS = [
  { id: 'beginner', label: 'Beginner', description: 'New to programming', icon: 'leaf' },
  { id: 'intermediate', label: 'Intermediate', description: 'Know basics', icon: 'code-slash' },
  { id: 'advanced', label: 'Advanced', description: 'Experienced coder', icon: 'rocket' },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const { setStudent } = useStudentStore();
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [level, setLevel] = useState('beginner');
  const [isLoading, setIsLoading] = useState(false);

  const handleNext = () => {
    if (step === 1 && !name.trim()) {
      Alert.alert('Name Required', 'Please enter your name to continue.');
      return;
    }
    if (step < 3) {
      setStep(step + 1);
    } else {
      handleComplete();
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    } else {
      router.back();
    }
  };

  const handleComplete = async () => {
    setIsLoading(true);
    try {
      const student = await createStudent(name.trim(), email.trim() || undefined);
      // Update the student with selected level
      const studentWithLevel = { ...student, proficiency_level: level };
      setStudent(studentWithLevel);
      router.replace('/(tabs)');
    } catch (error) {
      console.error('Error creating student:', error);
      Alert.alert('Error', 'Failed to create profile. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const renderStep1 = () => (
    <View style={styles.stepContainer}>
      <View style={styles.iconContainer}>
        <Ionicons name="person" size={48} color="#6366F1" />
      </View>
      <Text style={styles.stepTitle}>What's your name?</Text>
      <Text style={styles.stepDescription}>
        I'll use this to personalize your learning experience
      </Text>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        placeholder="Enter your name"
        placeholderTextColor="#9CA3AF"
        autoFocus
        returnKeyType="next"
        onSubmitEditing={handleNext}
      />
    </View>
  );

  const renderStep2 = () => (
    <View style={styles.stepContainer}>
      <View style={styles.iconContainer}>
        <Ionicons name="mail" size={48} color="#6366F1" />
      </View>
      <Text style={styles.stepTitle}>Your email (optional)</Text>
      <Text style={styles.stepDescription}>
        I can send you daily Python practice problems
      </Text>
      <TextInput
        style={styles.input}
        value={email}
        onChangeText={setEmail}
        placeholder="Enter your email (optional)"
        placeholderTextColor="#9CA3AF"
        keyboardType="email-address"
        autoCapitalize="none"
        returnKeyType="next"
        onSubmitEditing={handleNext}
      />
      <TouchableOpacity onPress={handleNext}>
        <Text style={styles.skipText}>Skip for now</Text>
      </TouchableOpacity>
    </View>
  );

  const renderStep3 = () => (
    <View style={styles.stepContainer}>
      <View style={styles.iconContainer}>
        <Ionicons name="school" size={48} color="#6366F1" />
      </View>
      <Text style={styles.stepTitle}>Your Python level?</Text>
      <Text style={styles.stepDescription}>
        This helps me tailor lessons just for you
      </Text>
      <View style={styles.levelsContainer}>
        {LEVELS.map((lvl) => (
          <TouchableOpacity
            key={lvl.id}
            style={[
              styles.levelCard,
              level === lvl.id && styles.levelCardSelected,
            ]}
            onPress={() => setLevel(lvl.id)}
          >
            <View
              style={[
                styles.levelIcon,
                level === lvl.id && styles.levelIconSelected,
              ]}
            >
              <Ionicons
                name={lvl.icon as any}
                size={24}
                color={level === lvl.id ? '#fff' : '#6366F1'}
              />
            </View>
            <Text
              style={[
                styles.levelLabel,
                level === lvl.id && styles.levelLabelSelected,
              ]}
            >
              {lvl.label}
            </Text>
            <Text style={styles.levelDescription}>{lvl.description}</Text>
            {level === lvl.id && (
              <Ionicons
                name="checkmark-circle"
                size={24}
                color="#6366F1"
                style={styles.checkmark}
              />
            )}
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#1F2937" />
          </TouchableOpacity>
          <View style={styles.progressContainer}>
            {[1, 2, 3].map((s) => (
              <View
                key={s}
                style={[
                  styles.progressDot,
                  s <= step && styles.progressDotActive,
                ]}
              />
            ))}
          </View>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {step === 1 && renderStep1()}
          {step === 2 && renderStep2()}
          {step === 3 && renderStep3()}
        </ScrollView>

        {/* Footer */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[
              styles.nextButton,
              step === 1 && !name.trim() && styles.nextButtonDisabled,
            ]}
            onPress={handleNext}
            disabled={isLoading || (step === 1 && !name.trim())}
          >
            {isLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Text style={styles.nextButtonText}>
                  {step === 3 ? 'Start Learning' : 'Continue'}
                </Text>
                <Ionicons name="arrow-forward" size={20} color="#fff" />
              </>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  keyboardView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  progressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E5E7EB',
  },
  progressDotActive: {
    backgroundColor: '#6366F1',
    width: 24,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
  },
  stepContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  iconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  stepTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 8,
  },
  stepDescription: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 32,
    paddingHorizontal: 20,
  },
  input: {
    width: '100%',
    height: 56,
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 17,
    color: '#1F2937',
    textAlign: 'center',
  },
  skipText: {
    marginTop: 16,
    fontSize: 15,
    color: '#6366F1',
    fontWeight: '500',
  },
  levelsContainer: {
    width: '100%',
    gap: 12,
  },
  levelCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    padding: 16,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  levelCardSelected: {
    borderColor: '#6366F1',
    backgroundColor: '#EEF2FF',
  },
  levelIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  levelIconSelected: {
    backgroundColor: '#6366F1',
  },
  levelLabel: {
    fontSize: 17,
    fontWeight: '600',
    color: '#374151',
    flex: 1,
  },
  levelLabelSelected: {
    color: '#4F46E5',
  },
  levelDescription: {
    fontSize: 13,
    color: '#9CA3AF',
    position: 'absolute',
    bottom: 16,
    left: 80,
  },
  checkmark: {
    marginLeft: 8,
  },
  footer: {
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 10 : 20,
  },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6366F1',
    height: 56,
    borderRadius: 12,
    gap: 8,
  },
  nextButtonDisabled: {
    backgroundColor: '#9CA3AF',
  },
  nextButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
});
