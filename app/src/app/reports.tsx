import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { DailyReportPanel } from '@/components/daily-report';
import { PeriodReportPanel } from '@/components/period-report';
import { Segmented } from '@/components/segmented';
import { space, useTheme } from '@/theme';

type Range = 'daily' | 'weekly' | 'monthly';

/** Reports, reached from Status: today's report and the week and month in numbers. */
export default function Reports() {
  const c = useTheme();
  const [range, setRange] = useState<Range>('daily');
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.background }} contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxxl, gap: space.xl }} contentInsetAdjustmentBehavior="automatic">
      <Segmented
        value={range}
        onChange={setRange}
        options={[
          { value: 'daily', label: 'Today' },
          { value: 'weekly', label: 'Week' },
          { value: 'monthly', label: 'Month' },
        ]}
      />
      <View>{range === 'daily' ? <DailyReportPanel /> : <PeriodReportPanel range={range} />}</View>
    </ScrollView>
  );
}
