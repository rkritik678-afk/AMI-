import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Speech from 'expo-speech';
import { useStudentStore } from '../../src/stores/studentStore';
import { ChatBubble } from '../../src/components/ChatBubble';
import { VoiceButton } from '../../src/components/VoiceButton';
import { AttentionMonitor } from '../../src/components/AttentionMonitor';
import { QuizModal } from '../../src/components/QuizModal';
import {
  createSession,
  sendMessage,
  getWelcomeMessage,
  getChatHistory,
  generateQuiz,
  endSession,
} from '../../src/services/api';

interface Message {
  id: string;
  role: 'student' | 'ami';
  content: string;
  timestamp: string;
  isQuestion?: boolean;
}

export default function LearnScreen() {
  const router = useRouter();
  const { student, session, setSession, isInitialized, loadFromStorage } = useStudentStore();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [attentionEnabled, setAttentionEnabled] = useState(false);
  const [attentionLevel, setAttentionLevel] = useState(100);
  const [showQuiz, setShowQuiz] = useState(false);
  const [quizQuestions, setQuizQuestions] = useState([]);
  const [speakingEnabled, setSpeakingEnabled] = useState(true);
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    loadFromStorage();
  }, []);

  useEffect(() => {
    if (!isInitialized) return;
    
    if (!student) {
      // Delay navigation to prevent race conditions
      const timer = setTimeout(() => {
        router.replace('/(tabs)');
      }, 100);
      return () => clearTimeout(timer);
    }
    
    initializeSession();
    
    return () => {
      if (session) {
        endSession(session.id).catch(console.error);
      }
    };
  }, [student, isInitialized]);

  const initializeSession = async () => {
    if (!student) return;
    setIsLoading(true);
    try {
      // Create new session
      const newSession = await createSession(student.id);
      setSession(newSession);

      // Get welcome message
      const welcomeData = await getWelcomeMessage(student.id, newSession.id);
      
      const welcomeMsg: Message = {
        id: Date.now().toString(),
        role: 'ami',
        content: welcomeData.welcome_message,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages([welcomeMsg]);

      // Speak welcome message
      if (speakingEnabled) {
        speakText(welcomeData.welcome_message);
      }
    } catch (error) {
      console.error('Error initializing session:', error);
      // Fallback welcome message
      const fallbackMsg: Message = {
        id: Date.now().toString(),
        role: 'ami',
        content: `Hello ${student.name}! I'm Ami, your Python teacher. I'm excited to help you learn Python today! What would you like to start with?`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages([fallbackMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const speakText = (text: string) => {
    // Clean text for speech
    let cleanText = text
      .replace(/```[\s\S]*?```/g, 'code block shown on screen')
      .replace(/\[DIAGRAM:[^\]]+\]/g, 'diagram shown on screen')
      .replace(/\[QUESTION:[^\]]+\]/g, '')
      .replace(/\*\*/g, '')
      .replace(/\*/g, '');
    
    Speech.speak(cleanText, {
      language: 'en',
      rate: 0.9,
      pitch: 1.0,
    });
  };

  const handleSend = async () => {
    if (!inputText.trim() || !student || !session || isSending) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'student',
      content: inputText.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputText('');
    setIsSending(true);

    // Stop any ongoing speech
    Speech.stop();

    try {
      const response = await sendMessage(
        student.id,
        session.id,
        userMessage.content,
        undefined,
        attentionLevel
      );

      const amiMessage: Message = {
        id: response.message_id,
        role: 'ami',
        content: response.response,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isQuestion: response.is_question,
      };

      setMessages((prev) => [...prev, amiMessage]);

      // Speak response
      if (speakingEnabled) {
        speakText(response.response);
      }

      // Scroll to bottom
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (error) {
      console.error('Error sending message:', error);
      Alert.alert('Error', 'Failed to send message. Please try again.');
    } finally {
      setIsSending(false);
    }
  };

  const handleVoiceResult = (text: string) => {
    setInputText(text);
  };

  const handleAttentionChange = (level: number, faceDetected: boolean, emotion?: string) => {
    setAttentionLevel(level);
  };

  const handleQuizRequest = async () => {
    try {
      const quizData = await generateQuiz('Python basics', 'beginner', 3);
      if (quizData.questions && quizData.questions.length > 0) {
        setQuizQuestions(quizData.questions);
        setShowQuiz(true);
      }
    } catch (error) {
      console.error('Error generating quiz:', error);
      Alert.alert('Error', 'Could not generate quiz. Please try again.');
    }
  };

  const handleQuizComplete = (score: number, total: number) => {
    setShowQuiz(false);
    const resultMessage: Message = {
      id: Date.now().toString(),
      role: 'ami',
      content: `Great job on the quiz! You scored ${score}/${total}. ${score === total ? 'Perfect score! You\'re doing amazing!' : score >= total / 2 ? 'Good work! Keep practicing!' : 'Let\'s review these concepts together.'}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, resultMessage]);
    if (speakingEnabled) {
      speakText(resultMessage.content);
    }
  };

  const toggleSpeaking = () => {
    if (speakingEnabled) {
      Speech.stop();
    }
    setSpeakingEnabled(!speakingEnabled);
  };

  if (!student) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>Please set up your profile first</Text>
        <TouchableOpacity
          style={styles.setupButton}
          onPress={() => router.push('/onboarding')}
        >
          <Text style={styles.setupButtonText}>Set Up Profile</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#6366F1" />
        <Text style={styles.loadingText}>Starting your lesson...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.amiAvatar}>
            <Ionicons name="school" size={24} color="#fff" />
          </View>
          <View>
            <Text style={styles.headerTitle}>Ami</Text>
            <Text style={styles.headerSubtitle}>Your Python Teacher</Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={[styles.headerButton, speakingEnabled && styles.activeHeaderButton]}
            onPress={toggleSpeaking}
          >
            <Ionicons
              name={speakingEnabled ? 'volume-high' : 'volume-mute'}
              size={20}
              color={speakingEnabled ? '#6366F1' : '#9CA3AF'}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.headerButton, attentionEnabled && styles.activeHeaderButton]}
            onPress={() => setAttentionEnabled(!attentionEnabled)}
          >
            <Ionicons
              name="eye"
              size={20}
              color={attentionEnabled ? '#6366F1' : '#9CA3AF'}
            />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerButton} onPress={handleQuizRequest}>
            <Ionicons name="help-circle" size={20} color="#9CA3AF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Attention Monitor */}
      <AttentionMonitor
        isEnabled={attentionEnabled}
        onAttentionChange={handleAttentionChange}
      />

      {/* Chat Messages */}
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ChatBubble
            message={item.content}
            isAmi={item.role === 'ami'}
            timestamp={item.timestamp}
            isQuestion={item.isQuestion}
          />
        )}
        style={styles.messagesList}
        contentContainerStyle={styles.messagesContent}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
      />

      {/* Input Area */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <View style={styles.inputContainer}>
          <VoiceButton onVoiceResult={handleVoiceResult} isDisabled={isSending} />
          <TextInput
            style={styles.input}
            value={inputText}
            onChangeText={setInputText}
            placeholder="Ask Ami anything about Python..."
            placeholderTextColor="#9CA3AF"
            multiline
            maxLength={1000}
            editable={!isSending}
          />
          <TouchableOpacity
            style={[
              styles.sendButton,
              (!inputText.trim() || isSending) && styles.sendButtonDisabled,
            ]}
            onPress={handleSend}
            disabled={!inputText.trim() || isSending}
          >
            {isSending ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Ionicons name="send" size={20} color="#fff" />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* Quiz Modal */}
      <QuizModal
        visible={showQuiz}
        questions={quizQuestions}
        topic="Python Basics"
        onClose={() => setShowQuiz(false)}
        onComplete={handleQuizComplete}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#F9FAFB',
  },
  errorText: {
    fontSize: 16,
    color: '#6B7280',
    marginBottom: 16,
  },
  setupButton: {
    backgroundColor: '#6366F1',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  setupButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#6B7280',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    backgroundColor: '#fff',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  amiAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#6366F1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#6B7280',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  activeHeaderButton: {
    backgroundColor: '#EEF2FF',
  },
  messagesList: {
    flex: 1,
  },
  messagesContent: {
    paddingVertical: 16,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 12,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    gap: 8,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 100,
    backgroundColor: '#F3F4F6',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    color: '#1F2937',
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#6366F1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: '#9CA3AF',
  },
});
