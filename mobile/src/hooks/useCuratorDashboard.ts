import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { apiService } from '../api/apiService';
import { useLanguage } from '../context/LanguageContext';
import { CuratorDashboard } from '../types';
import { errorText } from '../utils/errors';

/** Curator dashboard data, reloaded whenever the screen comes into focus (e.g. after publishing a trail). */
export function useCuratorDashboard() {
  const { t, language } = useLanguage();
  const [data, setData] = useState<CuratorDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await apiService.getCuratorDashboard());
      setError(null);
    } catch (err) {
      setError(errorText(err, t, language, t.common.error));
    } finally {
      setRefreshing(false);
    }
  }, [t, language]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const refresh = () => {
    setRefreshing(true);
    load();
  };

  return { data, setData, error, refreshing, refresh, reload: load };
}
