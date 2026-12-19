import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Chip, ChipGroup } from '@/components/chip';
import { Icon } from '@/components/icon';
import { TextField } from '@/components/text-field';
import { addBasket, BASKET_NAME_MAX, useBaskets } from '@/lib/baskets';
import { radius, space, useTheme } from '@/theme';

/**
 * Log money's optional basket: one chip per basket of this type (tap again to take it off), and
 * "New basket" to make one right here. Picking a basket only tags the entry; the budget is the same.
 */
export function BasketPicker({ type, value, onChange }: { type: 'expense' | 'income'; value: string | null; onChange: (id: string | null) => void }) {
  const c = useTheme();
  const baskets = useBaskets(type);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');

  const create = () => {
    const id = addBasket(name, type);
    if (!id) return;
    onChange(id);
    setName('');
    setAdding(false);
  };

  return (
    <View style={{ gap: space.sm }}>
      <AppText variant="labelSmall" color="onSurfaceVariant">
        Basket (optional)
      </AppText>
      <ChipGroup>
        {baskets.map(({ basket }) => (
          <Chip key={basket.id} label={basket.name} selected={value === basket.id} onPress={() => onChange(value === basket.id ? null : basket.id)} />
        ))}
        {adding ? null : (
          <View style={{ borderRadius: radius.full, overflow: 'hidden' }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="New basket"
              onPress={() => setAdding(true)}
              android_ripple={{ color: c.ripple }}
              style={{ minHeight: 40, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.xs, borderRadius: radius.full, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.outlineVariant }}>
              <Icon name="add" size={16} color={c.onSurface} />
              <AppText variant="label" style={{ fontWeight: '600' }}>
                New basket
              </AppText>
            </Pressable>
          </View>
        )}
      </ChipGroup>
      {adding ? (
        <View style={{ gap: space.sm }}>
          <TextField
            label="Basket name"
            value={name}
            onChangeText={setName}
            placeholder={type === 'expense' ? 'e.g. Goa trip, Wedding' : 'e.g. Freelance, Side hustle'}
            autoCapitalize="words"
            autoFocus
            maxLength={BASKET_NAME_MAX}
            returnKeyType="done"
            onSubmitEditing={create}
          />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button label="Add basket" icon="add" size="sm" variant="tonal" disabled={!name.trim()} onPress={create} />
            <Button
              label="Cancel"
              size="sm"
              variant="text"
              onPress={() => {
                setAdding(false);
                setName('');
              }}
            />
          </View>
        </View>
      ) : baskets.length === 0 ? (
        <AppText variant="bodySmall" color="onSurfaceVariant">
          {type === 'expense' ? 'Group spends like a trip or a wedding and see what it cost in total.' : 'Group income like freelance work and see what it brought in.'} Your budget stays the same.
        </AppText>
      ) : null}
    </View>
  );
}
