import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface ChatBubbleProps {
  message: string;
  isAmi: boolean;
  timestamp?: string;
  isQuestion?: boolean;
}

export const ChatBubble: React.FC<ChatBubbleProps> = ({ message, isAmi, timestamp, isQuestion }) => {
  // Check for diagram markers
  const hasDiagram = message.includes('[DIAGRAM:');
  
  // Parse and format message
  const formatMessage = (text: string) => {
    // Handle code blocks
    let formatted = text;
    
    // Simple code detection
    if (formatted.includes('```')) {
      const parts = formatted.split('```');
      return parts.map((part, index) => {
        if (index % 2 === 1) {
          // This is a code block
          return (
            <View key={index} style={styles.codeBlock}>
              <Text style={styles.codeText}>{part.replace(/^python\n?|^\n/, '')}</Text>
            </View>
          );
        }
        return <Text key={index} style={isAmi ? styles.amiText : styles.studentText}>{part}</Text>;
      });
    }
    
    return <Text style={isAmi ? styles.amiText : styles.studentText}>{formatted}</Text>;
  };

  return (
    <View style={[styles.container, isAmi ? styles.amiContainer : styles.studentContainer]}>
      {isAmi && (
        <View style={styles.avatarContainer}>
          <View style={styles.avatar}>
            <Ionicons name="school" size={20} color="#fff" />
          </View>
        </View>
      )}
      <View style={[styles.bubble, isAmi ? styles.amiBubble : styles.studentBubble]}>
        {isQuestion && (
          <View style={styles.questionBadge}>
            <Ionicons name="help-circle" size={14} color="#FF9500" />
            <Text style={styles.questionLabel}>Question</Text>
          </View>
        )}
        <View style={styles.messageContent}>
          {formatMessage(message)}
        </View>
        {timestamp && (
          <Text style={styles.timestamp}>{timestamp}</Text>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    marginVertical: 4,
    paddingHorizontal: 12,
  },
  amiContainer: {
    justifyContent: 'flex-start',
  },
  studentContainer: {
    justifyContent: 'flex-end',
  },
  avatarContainer: {
    marginRight: 8,
    alignSelf: 'flex-end',
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#6366F1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bubble: {
    maxWidth: '80%',
    padding: 12,
    borderRadius: 18,
  },
  amiBubble: {
    backgroundColor: '#F3F4F6',
    borderBottomLeftRadius: 4,
  },
  studentBubble: {
    backgroundColor: '#6366F1',
    borderBottomRightRadius: 4,
    marginLeft: 'auto',
  },
  messageContent: {
    flexDirection: 'column',
  },
  amiText: {
    fontSize: 15,
    color: '#1F2937',
    lineHeight: 22,
  },
  studentText: {
    fontSize: 15,
    color: '#FFFFFF',
    lineHeight: 22,
  },
  codeBlock: {
    backgroundColor: '#1F2937',
    padding: 12,
    borderRadius: 8,
    marginVertical: 8,
  },
  codeText: {
    fontFamily: 'monospace',
    fontSize: 13,
    color: '#10B981',
  },
  timestamp: {
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  questionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  questionLabel: {
    fontSize: 12,
    color: '#FF9500',
    marginLeft: 4,
    fontWeight: '600',
  },
});
