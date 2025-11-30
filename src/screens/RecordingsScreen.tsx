import React, {useCallback, useEffect, useState} from 'react';
import {
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as FileSystem from 'expo-file-system';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {RootStackParamList} from '../types/navigationTypes';

const PRIMARY = '#fd3436';
const BACKGROUND = '#000000';
const TEXT = '#777069';
const SURFACE = '#edebe8';

type Props = NativeStackScreenProps<RootStackParamList, 'Recordings'>;

type RecordingItem = {
  id: string;
  fileName: string;
  displayName: string;
  uri: string;
  path: string; // file:// olmadan, PlayerScreen ile uyumlu
};

const sanitizeName = (name: string) => {
  return name.replace(/[^a-zA-Z0-9_\- ]/g, '_').trim();
};

const stripExtension = (name: string) => {
  const idx = name.lastIndexOf('.');
  if (idx === -1) return name;
  return name.substring(0, idx);
};

const RecordingsScreen: React.FC<Props> = ({navigation}) => {
  const [items, setItems] = useState<RecordingItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  const loadRecordings = useCallback(async () => {
    try {
      setLoading(true);
      const dirUri = FileSystem.documentDirectory;
      if (!dirUri) {
        Alert.alert('Hata', 'Kayıt klasörü bulunamadı.');
        return;
      }

      const entries = await FileSystem.readDirectoryAsync(dirUri);
      const filtered = entries.filter(name =>
        name.startsWith('psikosess_record_') && name.endsWith('.m4a'),
      );

      const mapped: RecordingItem[] = filtered
        .sort()
        .reverse()
        .map(name => {
          const uri = dirUri + name; // file:///...
          const path = uri.replace('file://', '');
          return {
            id: uri,
            fileName: name,
            displayName: stripExtension(name),
            uri,
            path,
          };
        });

      setItems(mapped);
    } catch (e) {
      console.error('Kayıtlar yüklenemedi', e);
      Alert.alert('Hata', 'Kayıt listesi yüklenirken bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = navigation.addListener('focus', () => {
      loadRecordings();
    });
    return unsub;
  }, [navigation, loadRecordings]);

  const handlePlay = useCallback(
    (item: RecordingItem) => {
      navigation.navigate('Player', {
        filePath: item.path,
      });
    },
    [navigation],
  );

  const startRename = useCallback((item: RecordingItem) => {
    setEditingId(item.id);
    setEditingName(stripExtension(item.fileName));
  }, []);

  const cancelRename = useCallback(() => {
    setEditingId(null);
    setEditingName('');
  }, []);

  const confirmRename = useCallback(async () => {
    if (!editingId) return;
    const entry = items.find(i => i.id === editingId);
    if (!entry) return;

    const dirUri = FileSystem.documentDirectory;
    if (!dirUri) {
      Alert.alert('Hata', 'Kayıt klasörü bulunamadı.');
      return;
    }

    const newBase = sanitizeName(editingName || stripExtension(entry.fileName));
    if (!newBase) {
      Alert.alert('Uyarı', 'Geçerli bir isim girin.');
      return;
    }

    const newFileName = `${newBase}.m4a`;
    const newUri = dirUri + newFileName;

    try {
      if (newUri === entry.uri) {
        cancelRename();
        return;
      }

      await FileSystem.moveAsync({from: entry.uri, to: newUri});
      await loadRecordings();
      cancelRename();
    } catch (e) {
      console.error('Yeniden adlandırma hatası', e);
      Alert.alert('Hata', 'Kayıt yeniden adlandırılamadı.');
    }
  }, [editingId, editingName, items, cancelRename, loadRecordings]);

  const renderItem = ({item}: {item: RecordingItem}) => {
    const isEditing = editingId === item.id;
    return (
      <View style={styles.itemContainer}>
        {isEditing ? (
          <View style={styles.editRow}>
            <TextInput
              style={styles.input}
              value={editingName}
              onChangeText={setEditingName}
              placeholder="Kayıt adı"
              placeholderTextColor={TEXT}
            />
            <TouchableOpacity style={styles.saveButton} onPress={confirmRename}>
              <Text style={styles.saveButtonText}>Kaydet</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={cancelRename}>
              <Text style={styles.cancelButtonText}>İptal</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <Text style={styles.itemTitle}>{item.displayName}</Text>
            <View style={styles.itemButtonsRow}>
              <TouchableOpacity
                style={styles.playButton}
                onPress={() => handlePlay(item)}>
                <Text style={styles.playButtonText}>Oynat</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.renameButton}
                onPress={() => startRename(item)}>
                <Text style={styles.renameButtonText}>Yeniden Adlandır</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {items.length === 0 && !loading ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>
            Henüz kayıt bulunamadı. Önce bir kayıt oluşturun.
          </Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BACKGROUND,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  listContent: {
    paddingBottom: 24,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    color: TEXT,
    textAlign: 'center',
  },
  itemContainer: {
    backgroundColor: '#151515',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: TEXT,
  },
  itemTitle: {
    color: SURFACE,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  itemButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  playButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: PRIMARY,
    marginRight: 8,
  },
  playButtonText: {
    color: BACKGROUND,
    fontWeight: '600',
  },
  renameButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: TEXT,
  },
  renameButtonText: {
    color: TEXT,
  },
  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: TEXT,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: SURFACE,
    marginRight: 8,
  },
  saveButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: PRIMARY,
    marginRight: 8,
  },
  saveButtonText: {
    color: BACKGROUND,
    fontWeight: '600',
  },
  cancelButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: TEXT,
  },
  cancelButtonText: {
    color: TEXT,
  },
});

export default RecordingsScreen;
