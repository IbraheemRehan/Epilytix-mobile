import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Switch,
  TextInput,
  Modal,
  ActivityIndicator,
  Alert,
  ScrollView,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { apiClient } from '../../../api/client';
import { theme } from '../../../theme/theme';

const DEFAULT_FOUNDERS = [
  {
    name: "Alexander Reid",
    role: "Chief Executive Officer",
    bio: "Former Principal Engineer managing distributed systems. Alexander leads Epilytix's architectural vision, demanding zero-tolerance for technical debt.",
    skills: ["Cloud Architecture", "System Design", "Protocol Specs"],
    image: "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=600&h=600&fit=crop",
    linkedin: "",
  },
  {
    name: "Priya Sharma",
    role: "Chief Technology Officer",
    bio: "Authored multiple patents in ML-based process automation. Priya governs the deployment of our proprietary RAG infrastructure and Vector LLM implementations.",
    skills: ["Python", "TensorFlow", "Vector Databases"],
    image: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=600&h=600&fit=crop",
    linkedin: "",
  },
  {
    name: "Marcus Thompson",
    role: "Chief Operating Officer",
    bio: "10 years managing bare-metal to cloud migrations for major European banks. He ensures our CI/CD pipelines never fail.",
    skills: ["Kubernetes", "Docker", "AWS/Azure Transit"],
    image: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=600&h=600&fit=crop",
    linkedin: "",
  },
  {
    name: "Elena Rostova",
    role: "VP of Engineering",
    bio: "Specializes in high-throughput backend architecture. Elena manages our international core development teams and enforces strict test-driven development.",
    skills: ["Rust", "Go", "Distributed Ledgers"],
    image: "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=600&h=600&fit=crop",
    linkedin: "",
  },
  {
    name: "David Chen",
    role: "Head of Cybersecurity",
    bio: "Zero-trust architecture specialist. David audits all enterprise deployments against ISO 27001, SOC 2 Type II, and stringent GDPR requirements.",
    skills: ["Pen-Testing", "Zero-Trust", "Cryptography"],
    image: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600&h=600&fit=crop",
    linkedin: "",
  },
  {
    name: "Sarah Jenkins",
    role: "Chief Revenue Officer",
    bio: "Bridges the gap between complex engineering systems and C-level business metrics. Sarah ensures every technical implementation directly drives ARR and operational efficiency.",
    skills: ["Enterprise Sales", "SaaS Strategy", "ROI Modeling"],
    image: "https://images.unsplash.com/photo-1598550874175-4d0ef43cb852?w=600&h=600&fit=crop",
    linkedin: "",
  }
];

export default function ContentManagementScreen() {
  const [groupedContent, setGroupedContent] = useState<any>({});
  const [founders, setFounders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'sections' | 'founders'>('founders');

  // Edit / Add Founder Form state
  const [showFounderModal, setShowFounderModal] = useState(false);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [founderName, setFounderName] = useState('');
  const [founderRole, setFounderRole] = useState('');
  const [founderLinkedin, setFounderLinkedin] = useState('');
  const [founderSkills, setFounderSkills] = useState('');
  const [founderBio, setFounderBio] = useState('');
  const [founderImage, setFounderImage] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchContent = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/content/all');
      const data = res.data?.data || res.data || {};
      setGroupedContent(data);
      
      // Extract co-founders
      if (data.about && Array.isArray(data.about.founders)) {
        setFounders(data.about.founders);
      } else {
        setFounders(DEFAULT_FOUNDERS);
      }
    } catch (err) {
      console.log('Error fetching content', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchContent();
  }, [fetchContent]);

  const handleToggleVisibility = async (section: string, currentVisible: boolean) => {
    try {
      await apiClient.patch(`/content/${section}/toggle`, {
        isVisible: !currentVisible,
      });
      fetchContent();
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to toggle visibility');
    }
  };

  const openFounderEditor = (index: number | null) => {
    setEditIndex(index);
    if (index !== null) {
      const f = founders[index];
      setFounderName(f.name || '');
      setFounderRole(f.role || '');
      setFounderLinkedin(f.linkedin || '');
      setFounderSkills((f.skills || []).join(', '));
      setFounderBio(f.bio || '');
      setFounderImage(f.image || '');
    } else {
      setFounderName('');
      setFounderRole('');
      setFounderLinkedin('');
      setFounderSkills('');
      setFounderBio('');
      setFounderImage('');
    }
    setShowFounderModal(true);
  };

  const getWordCount = (text: string) => {
    if (!text.trim()) return 0;
    return text.trim().split(/\s+/).length;
  };

  const handlePickFounderImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'We need access to your photos to upload an image.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setUploadingImage(true);
        const uri = result.assets[0].uri;
        const formData = new FormData();
        const filename = uri.split('/').pop() || 'founder.jpg';
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : `image`;
        
        formData.append('file', {
          uri,
          name: filename,
          type,
        } as any);

        const uploadRes = await apiClient.post('/upload', formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        });

        const uploadData = uploadRes.data?.data || uploadRes.data;
        setFounderImage(uploadData.url);
      }
    } catch (err: any) {
      Alert.alert('Error', 'Failed to upload image');
    } finally {
      setUploadingImage(false);
    }
  };

  const saveFoundersList = async (updatedList: any[]) => {
    try {
      setSaving(true);
      await apiClient.put('/content/about', {
        key: 'founders',
        value: updatedList,
      });
      setFounders(updatedList);
      setShowFounderModal(false);
      Alert.alert('Success', 'Executive Leadership list synced successfully!');
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to save co-founders');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveFounder = async () => {
    if (!founderName.trim() || !founderRole.trim()) {
      Alert.alert('Error', 'Name and Role are required');
      return;
    }

    const words = getWordCount(founderBio);
    if (words > 25) {
      Alert.alert('Error', 'Bio/Intro cannot exceed 25 words');
      return;
    }

    const parsedSkills = founderSkills
      .split(',')
      .map(s => s.trim())
      .filter(s => s.length > 0);

    const updatedFounders = [...founders];
    const newFounder = {
      name: founderName.trim(),
      role: founderRole.trim(),
      linkedin: founderLinkedin.trim(),
      bio: founderBio.trim(),
      skills: parsedSkills,
      image: founderImage,
    };

    if (editIndex !== null) {
      updatedFounders[editIndex] = newFounder;
    } else {
      updatedFounders.push(newFounder);
    }

    await saveFoundersList(updatedFounders);
  };

  const handleDeleteFounder = (index: number) => {
    Alert.alert('Delete Co-founder', 'Are you sure you want to remove this leader?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const updated = founders.filter((_, i) => i !== index);
          await saveFoundersList(updated);
        },
      },
    ]);
  };

  // Convert grouped database content to visible lists
  const sectionsList = Object.keys(groupedContent).map(sectionKey => ({
    section: sectionKey,
    isVisible: groupedContent[sectionKey]._isVisible ?? true,
  }));

  const renderSectionItem = ({ item }: { item: any }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.cardInfo}>
          <Text style={styles.sectionName}>{item.section.replace('_', ' ')}</Text>
        </View>
        <Switch
          value={item.isVisible}
          onValueChange={() => handleToggleVisibility(item.section, item.isVisible)}
          trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
          thumbColor={theme.colors.surface}
        />
      </View>
    </View>
  );

  const renderFounderItem = ({ item, index }: { item: any; index: number }) => (
    <View style={styles.founderCard}>
      {/* Photo banner */}
      <View style={styles.founderImageBanner}>
        {item.image ? (
          <Image 
            source={{ uri: item.image }} 
            style={styles.founderImageFull} 
            contentFit="cover" 
            contentPosition="top center" 
          />
        ) : (
          <View style={[styles.founderImageFull, styles.founderImagePlaceholder]}>
            <Text style={styles.founderInitial}>{(item.name?.[0] || 'E').toUpperCase()}</Text>
          </View>
        )}
        {/* Gradient-like scrim at bottom of photo */}
        <View style={styles.founderImageScrim} />
        {/* Action buttons float on photo */}
        <View style={styles.founderCardActions}>
          {item.linkedin ? (
            <TouchableOpacity
              style={styles.founderIconBtn}
              onPress={() => Linking.openURL(item.linkedin)}
            >
              <Ionicons name="logo-linkedin" size={15} color={theme.colors.text.primary} />
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity onPress={() => openFounderEditor(index)} style={styles.founderIconBtn}>
            <Ionicons name="pencil" size={15} color={theme.colors.text.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => handleDeleteFounder(index)}
            style={[styles.founderIconBtn, { borderColor: theme.colors.error + '66' }]}
          >
            <Ionicons name="trash-outline" size={15} color={theme.colors.error} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Info block */}
      <View style={styles.founderInfo}>
        <Text style={styles.founderName} numberOfLines={1}>{item.name}</Text>
        <Text style={styles.founderRole}>{item.role}</Text>

        {item.bio ? (
          <Text style={styles.founderBio} numberOfLines={4}>{item.bio}</Text>
        ) : null}

        {/* Skills chips */}
        {Array.isArray(item.skills) && item.skills.length > 0 && (
          <View style={styles.founderSkills}>
            {item.skills.map((skill: string, si: number) => (
              <View key={si} style={styles.founderSkillChip}>
                <Text style={styles.founderSkillText}>{skill}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Content Management</Text>
      </View>

      {/* Segmented Tab Switcher */}
      <View style={styles.tabContainer}>
        <TouchableOpacity 
          style={[styles.tabButton, activeTab === 'founders' && styles.tabButtonActive]}
          onPress={() => setActiveTab('founders')}
        >
          <Text style={[styles.tabText, activeTab === 'founders' && styles.tabTextActive]}>Co-Founders</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.tabButton, activeTab === 'sections' && styles.tabButtonActive]}
          onPress={() => setActiveTab('sections')}
        >
          <Text style={[styles.tabText, activeTab === 'sections' && styles.tabTextActive]}>Website Sections</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : activeTab === 'founders' ? (
        <View style={{ flex: 1 }}>
          <View style={{ paddingHorizontal: theme.spacing.md, marginBottom: theme.spacing.sm, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={styles.subtitle}>Executive Leadership Team</Text>
            <TouchableOpacity style={styles.addFounderBtn} onPress={() => openFounderEditor(null)}>
              <Ionicons name="add" size={16} color={theme.colors.text.inverse} />
              <Text style={styles.addFounderBtnText}>Add Leader</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            data={founders}
            keyExtractor={(_, index) => index.toString()}
            renderItem={renderFounderItem}
            contentContainerStyle={styles.listContent}
            onRefresh={fetchContent}
            refreshing={loading}
          />
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <Text style={[styles.subtitle, { paddingHorizontal: theme.spacing.md, marginBottom: theme.spacing.md }]}>Toggle Website Section Visibility</Text>
          <FlatList
            data={sectionsList}
            keyExtractor={(item) => item.section}
            renderItem={renderSectionItem}
            contentContainerStyle={styles.listContent}
            onRefresh={fetchContent}
            refreshing={loading}
          />
        </View>
      )}

      {/* Edit / Add Founder Modal */}
      <Modal visible={showFounderModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {editIndex !== null ? 'Edit Co-founder' : 'Add Co-founder'}
            </Text>
            
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 380 }} contentContainerStyle={{ paddingBottom: 10 }}>
              {/* Founder Image Uploader */}
              <View style={{ alignItems: 'center', marginBottom: theme.spacing.md }}>
                <TouchableOpacity style={styles.founderAvatarCircleLarge} onPress={handlePickFounderImage} activeOpacity={0.8}>
                  {uploadingImage ? (
                    <ActivityIndicator color={theme.colors.text.primary} />
                  ) : founderImage ? (
                    <Image source={{ uri: founderImage }} style={styles.founderAvatarImageLarge} />
                  ) : (
                    <Ionicons name="camera-outline" size={28} color={theme.colors.text.secondary} />
                  )}
                </TouchableOpacity>
                <Text style={styles.uploadHint}>Tap to upload photo</Text>
              </View>

              <Text style={styles.fieldLabel}>Full Name *</Text>
              <TextInput
                style={styles.modalInput}
                value={founderName}
                onChangeText={setFounderName}
                placeholder="e.g. Elena Rostova"
                placeholderTextColor={theme.colors.text.secondary}
              />

              <Text style={styles.fieldLabel}>Company Role / Title *</Text>
              <TextInput
                style={styles.modalInput}
                value={founderRole}
                onChangeText={setFounderRole}
                placeholder="e.g. VP of Engineering"
                placeholderTextColor={theme.colors.text.secondary}
              />

              <Text style={styles.fieldLabel}>LinkedIn Profile URL</Text>
              <TextInput
                style={styles.modalInput}
                value={founderLinkedin}
                onChangeText={setFounderLinkedin}
                placeholder="e.g. https://linkedin.com/in/username"
                placeholderTextColor={theme.colors.text.secondary}
                autoCapitalize="none"
              />

              <Text style={styles.fieldLabel}>Skills (comma separated)</Text>
              <TextInput
                style={styles.modalInput}
                value={founderSkills}
                onChangeText={setFounderSkills}
                placeholder="e.g. Rust, Go, Distributed Systems"
                placeholderTextColor={theme.colors.text.secondary}
              />

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.fieldLabel}>Biography / Intro</Text>
                <Text style={[
                  styles.wordCount, 
                  getWordCount(founderBio) > 25 && { color: '#E11D48' }
                ]}>
                  {getWordCount(founderBio)} / 25 words
                </Text>
              </View>
              <TextInput
                style={[styles.modalInput, styles.textArea]}
                value={founderBio}
                onChangeText={setFounderBio}
                multiline
                placeholder="Write a brief introduction (Max 25 words)"
                placeholderTextColor={theme.colors.text.secondary}
              />
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setShowFounderModal(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleSaveFounder} style={styles.submitBtn} disabled={saving}>
                {saving ? (
                  <ActivityIndicator color={theme.colors.text.inverse} size="small" />
                ) : (
                  <Text style={styles.submitBtnText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: theme.spacing.xxl },
  headerRow: { padding: theme.spacing.md, paddingBottom: 0 },
  title: { ...theme.typography.h2 },
  subtitle: { ...theme.typography.caption, color: theme.colors.text.secondary, fontWeight: 'bold' },
  listContent: { paddingHorizontal: theme.spacing.md, paddingBottom: theme.spacing.xl },
  card: { 
    backgroundColor: theme.colors.surface, 
    padding: theme.spacing.md, 
    borderRadius: theme.spacing.sm, 
    marginBottom: theme.spacing.md, 
    ...theme.shadows.small,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardInfo: { flex: 1 },
  sectionName: { ...theme.typography.h3, textTransform: 'capitalize' },
  
  // Tab styles
  tabContainer: {
    flexDirection: 'row',
    marginHorizontal: theme.spacing.md,
    marginVertical: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.spacing.sm,
    overflow: 'hidden',
  },
  tabButton: {
    flex: 1,
    paddingVertical: theme.spacing.sm,
    alignItems: 'center',
    backgroundColor: theme.colors.background,
  },
  tabButtonActive: {
    backgroundColor: theme.colors.primary, // White
  },
  tabText: {
    ...theme.typography.bodySmall,
    color: theme.colors.text.secondary,
    fontWeight: 'bold',
  },
  tabTextActive: {
    color: theme.colors.text.inverse, // Black
  },

  // ── Founder card styles ──────────────────────────────────────────────
  founderCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.md,
    marginHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.small,
  },
  founderImageBanner: {
    width: '100%',
    height: 200,
    position: 'relative',
  },
  founderImageFull: {
    width: '100%',
    height: '100%',
  },
  founderImagePlaceholder: {
    backgroundColor: theme.colors.surfaceHighlight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  founderInitial: {
    fontSize: 56,
    fontWeight: 'bold',
    color: theme.colors.text.secondary,
  },
  founderImageScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'transparent',
    borderBottomWidth: 60,
    borderBottomColor: 'rgba(0,0,0,0.55)',
  },
  founderCardActions: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    gap: 8,
  },
  founderIconBtn: {
    width: 32,
    height: 32,
    borderRadius: theme.borderRadius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface + 'CC',
    justifyContent: 'center',
    alignItems: 'center',
  },
  founderInfo: {
    padding: theme.spacing.lg,
  },
  founderAvatarCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: theme.colors.surfaceHighlight,
    borderWidth: 1,
    borderColor: theme.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  founderAvatarImage: {
    width: '100%',
    height: '100%',
  },
  founderAvatarText: {
    ...theme.typography.h3,
    color: theme.colors.text.primary,
  },
  founderName: {
    ...theme.typography.h3,
    marginBottom: 2,
  },
  founderRole: {
    ...theme.typography.caption,
    color: theme.colors.primary,
    fontWeight: 'bold',
    marginBottom: 8,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  founderBio: {
    ...theme.typography.bodySmall,
    color: theme.colors.text.secondary,
    lineHeight: 20,
    marginBottom: theme.spacing.md,
  },
  founderSkills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  founderSkillChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.colors.primary + '55',
    backgroundColor: theme.colors.primary + '15',
  },
  founderSkillText: {
    ...theme.typography.caption,
    color: theme.colors.primary,
    fontWeight: '600',
    fontSize: 11,
  },
  founderActions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
    justifyContent: 'flex-end',
  },
  actionIconButton: {
    width: 32,
    height: 32,
    borderRadius: theme.borderRadius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceHighlight,
  },
  addFounderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 6,
    borderRadius: theme.spacing.sm,
    gap: theme.spacing.xs,
  },
  addFounderBtnText: {
    ...theme.typography.caption,
    color: theme.colors.text.inverse,
    fontWeight: 'bold',
  },

  // Modal styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: theme.spacing.xl },
  modalCard: { backgroundColor: theme.colors.surface, borderRadius: theme.spacing.md, padding: theme.spacing.xl, borderWidth: 1, borderColor: theme.colors.border },
  modalTitle: { ...theme.typography.h3, marginBottom: theme.spacing.lg },
  fieldLabel: { ...theme.typography.caption, fontWeight: 'bold', marginBottom: theme.spacing.xs, marginLeft: 2 },
  modalInput: { 
    borderWidth: 1, 
    borderColor: theme.colors.border, 
    borderRadius: theme.spacing.sm, 
    padding: theme.spacing.md, 
    ...theme.typography.body, 
    marginBottom: theme.spacing.md,
    color: theme.colors.text.primary,
    backgroundColor: theme.colors.surfaceHighlight,
  },
  textArea: { minHeight: 100, textAlignVertical: 'top' },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: theme.spacing.md, marginTop: theme.spacing.md },
  cancelBtn: { padding: theme.spacing.md },
  cancelBtnText: { ...theme.typography.body, color: theme.colors.text.secondary },
  submitBtn: { backgroundColor: theme.colors.primary, paddingHorizontal: theme.spacing.xl, paddingVertical: theme.spacing.md, borderRadius: theme.spacing.sm },
  submitBtnText: { ...theme.typography.body, color: theme.colors.text.inverse, fontWeight: 'bold' },
  founderAvatarCircleLarge: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: theme.colors.surfaceHighlight,
    borderWidth: 1,
    borderColor: theme.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  founderAvatarImageLarge: {
    width: '100%',
    height: '100%',
  },
  uploadHint: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
    marginTop: 4,
  },
  wordCount: {
    ...theme.typography.caption,
    color: theme.colors.text.secondary,
    marginBottom: theme.spacing.xs,
  },
});
