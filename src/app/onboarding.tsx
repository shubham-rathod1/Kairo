import { Card, Screen } from '@/components/screen';

/**
 * Intake: profession, income, current habits, body stats, diet, dreams.
 * Answers go to POST /v1/plans, which returns the curated plan.
 */
export default function OnboardingScreen() {
  return (
    <Screen title="Awakening" subtitle="Tell Kairo who you are and who you want to become.">
      <Card title="Step 1" body="Profession and income" />
      <Card title="Step 2" body="Body, training experience and diet" />
      <Card title="Step 3" body="Habits you have, habits you want" />
      <Card title="Step 4" body="Your dreams and goals" />
    </Screen>
  );
}
