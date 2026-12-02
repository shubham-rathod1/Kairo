import { Host, Switch } from '@expo/ui';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { FormScreen } from '@/components/form-screen';
import { Segmented } from '@/components/segmented';
import { Surface } from '@/components/section';
import { TextField } from '@/components/text-field';
import { money, num } from '@/lib/format';
import { moneyRules, type MoneySetup } from '@/lib/ledger';
import { decimalInput } from '@/lib/numbers';
import { useGame } from '@/store/game';
import { space, useTheme } from '@/theme';

type Mode = MoneySetup['saveMode'];

/**
 * Budget setup: the user decides what "left to spend" is. Income (from the plan) minus what they save
 * (a % or a fixed amount) minus fixed bills, plus income they log this month if they want it counted.
 */
export default function MoneySetupScreen() {
  const c = useTheme();
  const plan = useGame((s) => s.plan);
  const profile = useGame((s) => s.profile);
  const setup = useGame((s) => s.moneySetup);
  const save = useGame((s) => s.setMoneySetup);
  const income = profile?.monthlyIncome ?? 0;
  const start = plan ? moneyRules(setup, income, plan.money) : null;
  const [mode, setMode] = useState<Mode>(setup?.saveMode ?? 'pct');
  const [value, setValue] = useState(setup ? String(setup.save) : String(start?.savePct ?? 0));
  const [bills, setBills] = useState(start?.bills ? String(start.bills) : '');
  const [addIncome, setAddIncome] = useState(start?.addIncome ?? true);

  if (!plan || !profile || !start) {
    return (
      <FormScreen title="No Plan Yet" body="Finish your plan first, then set up your budget." cta="Close" canSubmit onSubmit={() => router.back()}>
        {null}
      </FormScreen>
    );
  }

  const fmt = money(profile.currency);
  const next = { saveMode: mode, save: num(value), bills: num(bills), addIncome };
  const rules = moneyRules({ ...next, at: 0 }, income, plan.money);
  const left = income - rules.saveTarget - rules.bills;
  const switchMode = (m: Mode) => {
    if (m === mode) return;
    // Keep the same saving when switching, shown the other way.
    setValue(String(m === 'pct' ? rules.savePct : rules.saveTarget));
    setMode(m);
  };

  return (
    <FormScreen
      title="Budget Setup"
      body="Decide what Left to spend means for you. It updates Wealth, the spending check and your reports."
      cta="Save"
      canSubmit={(mode === 'amount' || num(value) <= 100) && left >= 0}
      error={left < 0 ? 'Saving and bills are more than your income. Lower one of them.' : undefined}
      onSubmit={() => {
        save(next);
        router.back();
      }}>
      <View style={{ gap: space.sm }}>
        <AppText variant="titleSmall">Save each month</AppText>
        <Segmented
          value={mode}
          options={[
            { value: 'pct', label: '% of income' },
            { value: 'amount', label: 'Fixed amount' },
          ]}
          onChange={switchMode}
        />
        <TextField
          label={mode === 'pct' ? 'Saving' : 'Saving amount'}
          value={value}
          onChangeText={(v) => setValue(decimalInput(v, { comma: 'thousands', places: mode === 'pct' ? 1 : 2 }))}
          keyboardType="decimal-pad"
          suffix={mode === 'pct' ? '%' : profile.currency}
          maxLength={mode === 'pct' ? 5 : 12}
        />
      </View>

      <TextField
        label="Fixed bills a month"
        value={bills}
        onChangeText={(v) => setBills(decimalInput(v, { comma: 'thousands' }))}
        keyboardType="decimal-pad"
        suffix={profile.currency}
        maxLength={12}
        placeholder="Rent, EMIs, subscriptions"
      />
      <AppText variant="bodySmall" color="onSurfaceVariant" style={{ marginTop: -space.sm }}>
        Money that goes out every month anyway. Leave these out of your logged expenses so they are not counted twice.
      </AppText>

      <Surface>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <View style={{ flex: 1, gap: space.xxs }}>
            <AppText variant="titleSmall">Count income I log</AppText>
            <AppText variant="bodySmall" color="onSurfaceVariant">
              {addIncome ? 'A bonus or refund you log this month adds to Left to spend.' : 'Logged income is kept aside, not added to Left to spend.'}
            </AppText>
          </View>
          <Host matchContents seedColor={c.primary}>
            <Switch value={addIncome} onValueChange={setAddIncome} />
          </Host>
        </View>
      </Surface>

      <Surface>
        <View style={{ gap: space.sm }}>
          <Line label="Monthly income" value={fmt.format(income)} />
          <Line label={`Saving${rules.savePct ? ` (${rules.savePct}%)` : ''}`} value={`− ${fmt.format(rules.saveTarget)}`} />
          <Line label="Fixed bills" value={`− ${fmt.format(rules.bills)}`} />
          <View style={{ height: 1, backgroundColor: c.hairline }} />
          <Line label="Left to spend a month" value={fmt.format(Math.max(0, left))} strong />
        </View>
      </Surface>

      <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/plan/[section]', params: { section: 'money' } })} hitSlop={8}>
        <AppText variant="label" style={{ color: c.primary }}>
          Income changed? Edit it in your plan
        </AppText>
      </Pressable>
    </FormScreen>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
      <AppText variant={strong ? 'titleSmall' : 'bodySmall'} color={strong ? 'onSurface' : 'onSurfaceVariant'}>
        {label}
      </AppText>
      <AppText variant={strong ? 'titleSmall' : 'bodySmall'}>{value}</AppText>
    </View>
  );
}
