import { useI18n } from './use-i18n';

export const useResultsLanguage = () => {
  const { t: baseT, currentLanguage, isLoading } = useI18n();

  // Function wrapper untuk results page dengan fallback
  const t = (key: string, params?: Record<string, string | number>): string => {
    // Coba dapatkan dari namespace results terlebih dahulu
    const resultKey = `results.${key}`;
    const result = baseT(resultKey, params);
    
    // Jika hasil sama dengan key (artinya tidak ditemukan), coba tanpa namespace
    if (result === resultKey) {
      return baseT(key, params);
    }
    
    return result;
  };

  return {
    t,
    currentLanguage,
    isLoading,
  };
};
