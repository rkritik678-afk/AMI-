import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Platform } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';

interface AttentionMonitorProps {
  isEnabled: boolean;
  onAttentionChange: (level: number, faceDetected: boolean, emotion?: string) => void;
}

export const AttentionMonitor: React.FC<AttentionMonitorProps> = ({ isEnabled, onAttentionChange }) => {
  const [permission, requestPermission] = useCameraPermissions();
  const [showCamera, setShowCamera] = useState(false);
  const [faceDetected, setFaceDetected] = useState(true);
  const [attentionLevel, setAttentionLevel] = useState(100);
  const cameraRef = useRef(null);

  // Simulated attention tracking - in production, use face detection ML
  useEffect(() => {
    if (!isEnabled) return;

    const interval = setInterval(() => {
      // Simulate attention fluctuation
      const newLevel = Math.max(50, Math.min(100, attentionLevel + (Math.random() - 0.5) * 10));
      setAttentionLevel(newLevel);
      onAttentionChange(newLevel, faceDetected, undefined);
    }, 5000);

    return () => clearInterval(interval);
  }, [isEnabled, attentionLevel]);

  const handleCameraToggle = async () => {
    if (!permission?.granted) {
      await requestPermission();
    }
    setShowCamera(!showCamera);
  };

  const getAttentionColor = () => {
    if (attentionLevel >= 80) return '#10B981';
    if (attentionLevel >= 50) return '#F59E0B';
    return '#EF4444';
  };

  if (!isEnabled) return null;

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.indicator} onPress={handleCameraToggle}>
        <View style={[styles.dot, { backgroundColor: getAttentionColor() }]} />
        <Ionicons 
          name={faceDetected ? 'eye' : 'eye-off'} 
          size={16} 
          color={getAttentionColor()} 
        />
        <Text style={[styles.label, { color: getAttentionColor() }]}>
          {Math.round(attentionLevel)}%
        </Text>
      </TouchableOpacity>

      <Modal visible={showCamera} animationType="slide" transparent>
        <View style={styles.modalContainer}>
          <View style={styles.cameraContainer}>
            <View style={styles.cameraHeader}>
              <Text style={styles.cameraTitle}>Attention Monitor</Text>
              <TouchableOpacity onPress={() => setShowCamera(false)}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
            
            {permission?.granted ? (
              <CameraView
                ref={cameraRef}
                style={styles.camera}
                facing="front"
              />
            ) : (
              <View style={styles.permissionContainer}>
                <Ionicons name="camera-outline" size={48} color="#9CA3AF" />
                <Text style={styles.permissionText}>Camera permission required</Text>
                <TouchableOpacity style={styles.permissionButton} onPress={requestPermission}>
                  <Text style={styles.permissionButtonText}>Grant Permission</Text>
                </TouchableOpacity>
              </View>
            )}
            
            <View style={styles.statsContainer}>
              <View style={styles.stat}>
                <Text style={styles.statLabel}>Attention</Text>
                <Text style={[styles.statValue, { color: getAttentionColor() }]}>
                  {Math.round(attentionLevel)}%
                </Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statLabel}>Face Detected</Text>
                <Ionicons 
                  name={faceDetected ? 'checkmark-circle' : 'close-circle'} 
                  size={24} 
                  color={faceDetected ? '#10B981' : '#EF4444'} 
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 12,
    right: 12,
    zIndex: 100,
  },
  indicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraContainer: {
    width: '90%',
    maxWidth: 400,
    backgroundColor: '#1F2937',
    borderRadius: 20,
    overflow: 'hidden',
  },
  cameraHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#374151',
  },
  cameraTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  camera: {
    height: 300,
    width: '100%',
  },
  permissionContainer: {
    height: 300,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  permissionText: {
    color: '#9CA3AF',
    marginTop: 12,
    fontSize: 16,
  },
  permissionButton: {
    marginTop: 16,
    backgroundColor: '#6366F1',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  permissionButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 20,
  },
  stat: {
    alignItems: 'center',
  },
  statLabel: {
    color: '#9CA3AF',
    fontSize: 12,
    marginBottom: 4,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
  },
});
