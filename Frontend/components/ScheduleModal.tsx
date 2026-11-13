import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Keyboard, Modal, Pressable, ScrollView, StyleSheet,
  Text, TextInput, TouchableOpacity, useWindowDimensions, View,
} from 'react-native';
import { supabase } from '../lib/supabase';

type Row = {
  key: string;
  id: string | null;
  time_slot: string;
  cells: string[];
};

type Table = {
  tableId: string;
  dateLabel: string;
  slots: Row[];
};

type Props = {
  visible: boolean;
  onClose: () => void;
  isMentor: boolean;
  canView: boolean;
  regionalCode: string;
};

const COLS = ['red1', 'red2', 'red3', 'blue1', 'blue2', 'blue3'] as const;
const LABELS = ['Red 1', 'Red 2', 'Red 3', 'Blue 1', 'Blue 2', 'Blue 3'];
const PER_BLOCK = 3;
const LABEL_W = 64;
const PAD = 12;

const newId = () => `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

let slotCounter = 0;
const blankSlot = (): Row => {
  slotCounter += 1;
  return { key: `new-${slotCounter}`, id: null, time_slot: '', cells: COLS.map(() => '') };
};

const blankTable = (): Table => ({
  tableId: newId(),
  dateLabel: '',
  slots: [blankSlot(), blankSlot(), blankSlot()],
});

const toRow = (r: any): Row => ({
  key: r.id,
  id: r.id,
  time_slot: r.time_slot ?? '',
  cells: COLS.map((c) => r[c] ?? ''),
});

const chunk = <T,>(arr: T[], n: number) => {
  const out: { items: T[]; offset: number }[] = [];
  for (let i = 0; i < arr.length; i += n) out.push({ items: arr.slice(i, i + n), offset: i });
  return out;
};

export default function ScheduleModal({ visible, onClose, isMentor, canView, regionalCode }: Props) {  const { width } = useWindowDimensions();
  const [tables, setTables] = useState<Table[]>([]);
  const [scouts, setScouts] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [picker, setPicker] = useState<{ t: number; s: number; p: number } | null>(null);
  const [query, setQuery] = useState('');
  const dirtyRef = useRef(false);

  const colW = (width - PAD * 2 - LABEL_W) / PER_BLOCK;

  const load = useCallback(async () => {
    const { data, error } = await supabase
	.from('scouting_schedule')
	.select('*')
	.eq('regional_code', regionalCode)
	.order('sort_order', { ascending: true });
    if (error) {
      Alert.alert('Error', error.message);
    } else {
      const order: string[] = [];
      const map: Record<string, Table> = {};
      (data ?? []).forEach((r: any) => {
        const tid = r.table_id ?? 'main';
        if (!map[tid]) {
          map[tid] = { tableId: tid, dateLabel: r.date_label ?? '', slots: [] };
          order.push(tid);
        }
        map[tid].slots.push(toRow(r));
      });
      setTables(order.length ? order.map((id) => map[id]) : [blankTable()]);
      setDirty(false);
      dirtyRef.current = false;
    }
    setLoading(false);
  }, [regionalCode]);

  const loadScouts = useCallback(async () => {
    const { data } = await supabase.rpc('get_scout_usernames');
    setScouts((data ?? []).map((p: any) => p.username as string).filter(Boolean));
  }, []);

  useEffect(() => {
    if (!visible || !canView) return;
    setLoading(true);
    load();
    if (isMentor) loadScouts();
    const channel = supabase
		.channel(`scouting_schedule_${regionalCode}`)
		.on(
			'postgres_changes',
			{
			event: '*',
			schema: 'public',
			table: 'scouting_schedule',
			filter: `regional_code=eq.${regionalCode}`,
			},
			() => {
			if (!dirtyRef.current) load();
			}
		)
		.subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [visible, canView, isMentor, load, loadScouts]);

  const markDirty = () => {
    dirtyRef.current = true;
    setDirty(true);
  };

  const editTable = (t: number, fn: (tb: Table) => Table) => {
    setTables((prev) => prev.map((tb, i) => (i === t ? fn(tb) : tb)));
    markDirty();
  };

  const setDate = (t: number, v: string) => editTable(t, (tb) => ({ ...tb, dateLabel: v }));

  const setTime = (t: number, s: number, v: string) =>
    editTable(t, (tb) => ({
      ...tb,
      slots: tb.slots.map((r, i) => (i === s ? { ...r, time_slot: v } : r)),
    }));

  const setCell = (t: number, s: number, p: number, v: string) =>
    editTable(t, (tb) => ({
      ...tb,
      slots: tb.slots.map((r, i) =>
        i === s ? { ...r, cells: r.cells.map((c, k) => (k === p ? v : c)) } : r
      ),
    }));

  const addSlot = (t: number) =>
    editTable(t, (tb) => ({ ...tb, slots: [...tb.slots, blankSlot()] }));

  const removeSlot = (t: number, s: number) =>
    editTable(t, (tb) => ({ ...tb, slots: tb.slots.filter((_, i) => i !== s) }));

  const addDate = () => {
    setTables((prev) => [...prev, blankTable()]);
    markDirty();
  };

  const removeTable = (t: number) => {
    Alert.alert('Delete date', 'Delete this entire schedule table?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          setTables((prev) => prev.filter((_, i) => i !== t));
          markDirty();
        },
      },
    ]);
  };

  const save = async () => {
    setSaving(true);
    try {
      const { data: existing, error: e1 } = await supabase
		.from('scouting_schedule')
		.select('id')
		.eq('regional_code', regionalCode);
      if (e1) throw e1;
      const keep = new Set(tables.flatMap((tb) => tb.slots.filter((r) => r.id).map((r) => r.id)));
      const toDelete = (existing ?? []).map((r: any) => r.id).filter((id: string) => !keep.has(id));
      if (toDelete.length) {
        const { error } = await supabase.from('scouting_schedule').delete().in('id', toDelete);
        if (error) throw error;
      }
      const payload = tables.flatMap((tb, t) =>
        tb.slots.map((r, s) => {
          const base: any = {
            sort_order: t * 1000 + s,
            table_id: tb.tableId,
            date_label: tb.dateLabel.trim(),
            time_slot: r.time_slot.trim(),
			regional_code: regionalCode,
          };
          COLS.forEach((c, j) => {
            base[c] = r.cells[j].trim();
          });
          if (r.id) base.id = r.id;
          return base;
        })
      );
      const withId = payload.filter((r) => r.id);
      const withoutId = payload.filter((r) => !r.id);
      if (withId.length) {
        const { error } = await supabase.from('scouting_schedule').upsert(withId);
        if (error) throw error;
      }
      if (withoutId.length) {
        const { error } = await supabase.from('scouting_schedule').insert(withoutId);
        if (error) throw error;
      }
      dirtyRef.current = false;
      await load();
    } catch (err: any) {
      Alert.alert('Error', err.message ?? 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    if (isMentor && dirty) {
      Alert.alert('Unsaved changes', 'Discard your edits?', [
        { text: 'Keep editing', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            dirtyRef.current = false;
            setDirty(false);
            onClose();
          },
        },
      ]);
      return;
    }
    onClose();
  };

  const openPicker = (t: number, s: number, p: number) => {
    if (!isMentor) return;
    setQuery('');
    setPicker({ t, s, p });
  };

  const choose = (name: string) => {
    if (picker) setCell(picker.t, picker.s, picker.p, name);
    setPicker(null);
  };

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? scouts.filter((u) => u.toLowerCase().includes(q)) : scouts;
  }, [query, scouts]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Scouting Schedule</Text>
          <TouchableOpacity onPress={handleClose}>
            <Text style={styles.close}>Close</Text>
          </TouchableOpacity>
        </View>

        {!canView ? (
          <Text style={styles.empty}>Only scouts and mentors can view the schedule.</Text>
        ) : loading ? (
          <ActivityIndicator style={{ marginTop: 40 }} color="#0071BC" />
        ) : (
          <>
            <ScrollView
              contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: 16 }}
              keyboardShouldPersistTaps="handled"
            >
              {tables.map((tb, t) => (
                <View key={tb.tableId} style={styles.tableWrap}>
                  {chunk(tb.slots, PER_BLOCK).map(({ items, offset }, b) => (
						<View key={b}>
	                      <View style={styles.row}>
                        <View style={[styles.headCell, styles.corner, { width: LABEL_W }]}>
						{b === 0 ? (
							<TextInput
							style={styles.dateInput}
							value={tb.dateLabel}
							onChangeText={(v) => setDate(t, v)}
							editable={isMentor}
							multiline
							placeholder="Friday, 10/3"
							placeholderTextColor="#888"
							/>
						) : (
							<Text style={styles.dateInput}>{tb.dateLabel}</Text>
						)}
						{isMentor && (
						<TouchableOpacity
							style={styles.delX}
							hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
							onPress={() => removeTable(t)}
						>
							<Text style={styles.delText}>✕</Text>
						</TouchableOpacity>
						)}
						</View>
                        {items.map((s, k) => {
                          const si = offset + k;
                          return (
                            <View key={s.key} style={[styles.timeHead, { width: colW }]}>
                              <TextInput
                                style={styles.timeInput}
                                value={s.time_slot}
                                onChangeText={(v) => setTime(t, si, v)}
                                editable={isMentor}
                                multiline
                                placeholder="10:00am~11:30am"
                                placeholderTextColor="#aaa"
                              />
							  {isMentor && tb.slots.length > 1 && (
								<TouchableOpacity
									style={styles.delX}
									hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
									onPress={() => removeSlot(t, si)}
								>
									<Text style={styles.delText}>✕</Text>
								</TouchableOpacity>
								)}
                            </View>
                          );
                        })}
                      </View>

                      {LABELS.map((label, p) => {
                        const red = p < 3;
                        return (
                          <View key={label} style={styles.row}>
                            <View
                              style={[
                                styles.labelCell,
                                { width: LABEL_W, backgroundColor: red ? '#F4B9B2' : '#BFD3F9' },
                              ]}
                            >
                              <Text style={styles.headText}>{label}</Text>
                            </View>
                            {items.map((s, k) => {
                              const si = offset + k;
                              return (
                                <TouchableOpacity
                                  key={s.key}
                                  activeOpacity={isMentor ? 0.6 : 1}
                                  onPress={() => openPicker(t, si, p)}
                                  style={[
                                    styles.cell,
                                    { width: colW, backgroundColor: red ? '#FEF6F5' : '#F4F6FF' },
                                  ]}
                                >
                                  <Text
                                    style={[styles.cellText, { color: red ? '#C0392B' : '#0071BC' }]}
                                    numberOfLines={2}
                                    adjustsFontSizeToFit
                                  >
                                    {s.cells[p]}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        );
                      })}
                    </View>
                  ))}

                  {isMentor && (
					<View style={styles.tableActions}>
						<TouchableOpacity style={styles.smallBtn} onPress={() => addSlot(t)}>
						<Text style={styles.smallText}>Add Time</Text>
						</TouchableOpacity>
						<TouchableOpacity style={styles.smallBtn} onPress={addDate}>
						<Text style={styles.smallText}>Add Date</Text>
						</TouchableOpacity>
					</View>
					)}
                </View>
              ))}

              {tables.length === 0 && <Text style={styles.empty}>No schedule yet.</Text>}
            </ScrollView>

            {isMentor && (
              <View style={styles.footer}>
                <TouchableOpacity
                  style={[styles.primaryBtn, (!dirty || saving) && styles.disabled]}
                  onPress={save}
                  disabled={!dirty || saving}
                >
                  {saving ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.primaryText}>Save</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </>
        )}
      </View>

      <Modal
        visible={!!picker}
        animationType="fade"
        transparent
        onRequestClose={() => setPicker(null)}
      >
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={Keyboard.dismiss} />
          <View style={styles.sheet}>
            <Pressable onPress={Keyboard.dismiss}>
              <Text style={styles.sheetTitle}>{picker ? LABELS[picker.p] : ''}</Text>
            </Pressable>
            <TextInput
              style={styles.search}
              value={query}
              onChangeText={setQuery}
              placeholder="Search scouts"
              placeholderTextColor="#aaa"
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={Keyboard.dismiss}
            />
            <FlatList
              data={matches}
              keyExtractor={(u) => u}
              keyboardShouldPersistTaps="handled"
              onScrollBeginDrag={Keyboard.dismiss}
              style={{ maxHeight: 240 }}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.option} onPress={() => choose(item)}>
                  <Text style={styles.optionText}>{item}</Text>
                </TouchableOpacity>
              )}
              ListEmptyComponent={<Text style={styles.empty}>No matching scouts</Text>}
            />
            <View style={styles.sheetFooter}>
              <TouchableOpacity style={styles.secondaryBtn} onPress={() => choose('')}>
                <Text style={styles.secondaryText}>Clear</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.secondaryBtn} onPress={() => setPicker(null)}>
                <Text style={styles.secondaryText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5', paddingTop: 56 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  title: { fontFamily: 'InterBold', fontSize: 22, color: '#222' },
  close: { fontFamily: 'InterBold', fontSize: 16, color: '#0071BC' },
  tableWrap: { marginBottom: 28 },
  blockGap: { marginTop: 10 },
  row: { flexDirection: 'row' },
  headCell: { height: 35 },
  corner: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 2,
    backgroundColor: '#d9d9d9',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#bbb',
  },
  dateInput: {
    fontFamily: 'InterBold',
    fontSize: 10,
    color: '#222',
    textAlign: 'center',
    padding: 0,
    width: '100%',
  },
  timeHead: {
    height: 35,
    backgroundColor: '#fff',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#bbb',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  timeInput: {
    fontFamily: 'InterBold',
    fontSize: 10,
    color: '#222',
    textAlign: 'center',
    padding: 0,
    width: '100%',
  },
  headText: { fontFamily: 'InterBold', fontSize: 11, color: '#222' },
  labelCell: {
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#bbb',
  },
  cell: {
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#bbb',
    paddingHorizontal: 3,
  },
  cellText: { fontFamily: 'InterBold', fontSize: 12, textAlign: 'center' },
  tableActions: { flexDirection: 'row', gap: 10, marginTop: 10 },
  smallBtn: {
    height: 15,
    paddingHorizontal: 5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dangerBtn: { borderColor: '#c0392b' },
  dangerText: { color: '#c0392b', fontFamily: 'InterBold', fontSize: 14 },
  empty: { textAlign: 'center', marginTop: 24, color: '#666', fontFamily: 'InterBold' },
  footer: { flexDirection: 'row', gap: 10, padding: 16, backgroundColor: '#fff' },
  primaryBtn: {
    flex: 1,
    backgroundColor: '#0071BC',
    borderRadius: 12,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryText: { color: '#fff', fontFamily: 'InterBold', fontSize: 16 },
  secondaryBtn: {
    borderRadius: 12,
    height: 44,
    paddingHorizontal: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#0071BC',
  },
  secondaryText: { color: '#0071BC', fontFamily: 'InterBold', fontSize: 15 },
  disabled: { opacity: 0.5 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-start',
    paddingTop: 90,
    paddingHorizontal: 20,
  },
  sheet: { backgroundColor: '#fff', borderRadius: 12, padding: 16 },
  sheetTitle: { fontFamily: 'InterBold', fontSize: 18, color: '#222', marginBottom: 10 },
  search: {
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    fontFamily: 'InterBold',
    fontSize: 15,
    marginBottom: 8,
  },
  option: {
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: '#ddd',
  },
  optionText: { fontFamily: 'InterBold', fontSize: 15, color: '#222' },
  sheetFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  smallText: { color: '#0071BC', fontFamily: 'InterBold', fontSize: 12 },
  delX: { position: 'absolute', top: 1, right: 3, zIndex: 2 },
  delText: { fontSize: 11, color: '#c0392b', fontFamily: 'InterBold' },
});