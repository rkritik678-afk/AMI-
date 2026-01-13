import React, { useState } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface Question {
  question: string;
  options: string[];
  correct_answer: number;
  explanation: string;
}

interface QuizModalProps {
  visible: boolean;
  questions: Question[];
  topic: string;
  onClose: () => void;
  onComplete: (score: number, total: number) => void;
}

export const QuizModal: React.FC<QuizModalProps> = ({
  visible,
  questions,
  topic,
  onClose,
  onComplete,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [score, setScore] = useState(0);
  const [showExplanation, setShowExplanation] = useState(false);

  const currentQuestion = questions[currentIndex];

  const handleSelectAnswer = (index: number) => {
    if (showResult) return;
    setSelectedAnswer(index);
  };

  const handleSubmit = () => {
    if (selectedAnswer === null) return;
    
    setShowResult(true);
    setShowExplanation(true);
    
    if (selectedAnswer === currentQuestion.correct_answer) {
      setScore(score + 1);
    }
  };

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setSelectedAnswer(null);
      setShowResult(false);
      setShowExplanation(false);
    } else {
      // Quiz complete
      onComplete(score + (selectedAnswer === currentQuestion.correct_answer ? 1 : 0), questions.length);
      resetQuiz();
    }
  };

  const resetQuiz = () => {
    setCurrentIndex(0);
    setSelectedAnswer(null);
    setShowResult(false);
    setShowExplanation(false);
    setScore(0);
  };

  const handleClose = () => {
    resetQuiz();
    onClose();
  };

  if (!currentQuestion) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.header}>
            <View>
              <Text style={styles.topicLabel}>{topic}</Text>
              <Text style={styles.progressText}>
                Question {currentIndex + 1} of {questions.length}
              </Text>
            </View>
            <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>

          <View style={styles.progressBar}>
            <View 
              style={[
                styles.progressFill, 
                { width: `${((currentIndex + 1) / questions.length) * 100}%` }
              ]} 
            />
          </View>

          <ScrollView style={styles.content}>
            <Text style={styles.question}>{currentQuestion.question}</Text>

            <View style={styles.options}>
              {currentQuestion.options.map((option, index) => {
                const isSelected = selectedAnswer === index;
                const isCorrect = index === currentQuestion.correct_answer;
                const showCorrectWrong = showResult && (isSelected || isCorrect);

                return (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.option,
                      isSelected && styles.selectedOption,
                      showCorrectWrong && isCorrect && styles.correctOption,
                      showCorrectWrong && isSelected && !isCorrect && styles.wrongOption,
                    ]}
                    onPress={() => handleSelectAnswer(index)}
                    disabled={showResult}
                  >
                    <View style={styles.optionContent}>
                      <Text style={[
                        styles.optionLetter,
                        isSelected && styles.selectedOptionText,
                        showCorrectWrong && isCorrect && styles.correctOptionText,
                        showCorrectWrong && isSelected && !isCorrect && styles.wrongOptionText,
                      ]}>
                        {String.fromCharCode(65 + index)}
                      </Text>
                      <Text style={[
                        styles.optionText,
                        isSelected && styles.selectedOptionText,
                        showCorrectWrong && isCorrect && styles.correctOptionText,
                        showCorrectWrong && isSelected && !isCorrect && styles.wrongOptionText,
                      ]}>
                        {option}
                      </Text>
                    </View>
                    {showCorrectWrong && (
                      <Ionicons
                        name={isCorrect ? 'checkmark-circle' : 'close-circle'}
                        size={24}
                        color={isCorrect ? '#10B981' : '#EF4444'}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            {showExplanation && (
              <View style={styles.explanationBox}>
                <Ionicons name="bulb" size={20} color="#F59E0B" />
                <Text style={styles.explanationText}>{currentQuestion.explanation}</Text>
              </View>
            )}
          </ScrollView>

          <View style={styles.footer}>
            {!showResult ? (
              <TouchableOpacity
                style={[
                  styles.submitButton,
                  selectedAnswer === null && styles.disabledButton,
                ]}
                onPress={handleSubmit}
                disabled={selectedAnswer === null}
              >
                <Text style={styles.submitButtonText}>Submit Answer</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
                <Text style={styles.nextButtonText}>
                  {currentIndex < questions.length - 1 ? 'Next Question' : 'Finish Quiz'}
                </Text>
                <Ionicons name="arrow-forward" size={20} color="#fff" />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  topicLabel: {
    fontSize: 14,
    color: '#6366F1',
    fontWeight: '600',
  },
  progressText: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 4,
  },
  closeButton: {
    padding: 4,
  },
  progressBar: {
    height: 4,
    backgroundColor: '#E5E7EB',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#6366F1',
  },
  content: {
    padding: 20,
    maxHeight: 400,
  },
  question: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    lineHeight: 26,
    marginBottom: 20,
  },
  options: {
    gap: 12,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
  },
  selectedOption: {
    borderColor: '#6366F1',
    backgroundColor: '#EEF2FF',
  },
  correctOption: {
    borderColor: '#10B981',
    backgroundColor: '#D1FAE5',
  },
  wrongOption: {
    borderColor: '#EF4444',
    backgroundColor: '#FEE2E2',
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  optionLetter: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E5E7EB',
    textAlign: 'center',
    lineHeight: 28,
    fontWeight: '700',
    color: '#6B7280',
    marginRight: 12,
  },
  optionText: {
    fontSize: 15,
    color: '#374151',
    flex: 1,
  },
  selectedOptionText: {
    color: '#4F46E5',
  },
  correctOptionText: {
    color: '#059669',
  },
  wrongOptionText: {
    color: '#DC2626',
  },
  explanationBox: {
    flexDirection: 'row',
    backgroundColor: '#FFFBEB',
    padding: 16,
    borderRadius: 12,
    marginTop: 20,
    gap: 12,
  },
  explanationText: {
    flex: 1,
    fontSize: 14,
    color: '#92400E',
    lineHeight: 20,
  },
  footer: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  submitButton: {
    backgroundColor: '#6366F1',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: '#9CA3AF',
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  nextButton: {
    backgroundColor: '#10B981',
    paddingVertical: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  nextButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
