/**
 * Hook for managing application context
 */

import { useEffect, useState } from "react";
import {
  getCurrentApplication,
  getApplicationConfig,
  setApplicationContext,
  type ApplicationConfig,
} from "@/lib/application-config";
import { supabase } from "@/lib/supabase";

export function useApplication() {
  const [currentApp, setCurrentApp] = useState<string>(() =>
    getCurrentApplication()
  );
  const [config, setConfig] = useState<ApplicationConfig>(() =>
    getApplicationConfig()
  );
  const [isInitialized, setIsInitialized] = useState(false);

  // Initialize application context
  useEffect(() => {
    const initializeApp = async () => {
      try {
        // Set application context in Supabase
        await setApplicationContext(supabase, currentApp);
        setIsInitialized(true);
      } catch (error) {
        console.warn("Failed to initialize application context:", error);
        setIsInitialized(true); // Continue anyway
      }
    };

    initializeApp();
  }, [currentApp]);

  // Update config when app changes
  useEffect(() => {
    setConfig(getApplicationConfig(currentApp));
  }, [currentApp]);

  const switchApplication = async (appId: string) => {
    try {
      await setApplicationContext(supabase, appId);
      setCurrentApp(appId);
    } catch (error) {
      console.error("Failed to switch application:", error);
      throw error;
    }
  };

  return {
    currentApp,
    config,
    isInitialized,
    switchApplication,
  };
}

/**
 * Hook for getting application-specific filters
 */
export function useApplicationFilters() {
  const { currentApp } = useApplication();

  return {
    application: currentApp,
  };
}

/**
 * Hook for adding application context to data
 */
export function useApplicationData() {
  const { currentApp } = useApplication();

  const withApplication = <T extends Record<string, any>>(data: T) => ({
    ...data,
    application: currentApp,
  });

  return {
    withApplication,
    currentApp,
  };
}

