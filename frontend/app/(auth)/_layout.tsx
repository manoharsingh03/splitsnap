import { Redirect } from 'expo-router';
import { useAuthStore } from '../../src/store';

export default function AuthIndex() {
  const { user } = useAuthStore();
  if (user) return <Redirect href="/(tabs)" />;
  return <Redirect href="/(auth)/login" />;
}
