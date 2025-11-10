"use client";

import { useEffect, useRef, useState, useCallback } from "react";

interface UseGameAudioProps {
  isPlaying: boolean;
  volume?: number;
  defaultTrack?: number; // Add option to set default track
}

export const useGameAudio = ({
  isPlaying,
  volume = 0.5,
  defaultTrack = 0,
}: UseGameAudioProps) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [currentTrack, setCurrentTrack] = useState(defaultTrack);
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Playlist lagu game dengan urutan [1][2][3] dan windahbasudara
  const playlist = [
    "/sounds/game-music[1].mp3",
    "/sounds/game-music[2].mp3",
    "/sounds/game-music[3].mp3",
    "/sounds/windahbasudara.mp3",
  ];

  // Track titles for better display
  const trackTitles = ["Music 1", "Music 2", "Music 3", "Music 4"];

  // Initialize audio element
  useEffect(() => {
    if (typeof window !== "undefined") {
      audioRef.current = new Audio();
      audioRef.current.volume = volume;
      audioRef.current.preload = "auto"; // Changed to auto for faster loading

      // Event listeners
      const handleCanPlay = () => {
        console.log("Audio can play, setting loaded to true");
        setIsLoaded(true);
        setError(null);
      };

      const handleLoadedData = () => {
        console.log("Audio data loaded");
        setIsLoaded(true);
        setError(null);
      };
      const handleError = (e: Event) => {
        const target = e.target as HTMLAudioElement;
        const errorInfo = {
          type: e.type,
          networkState: target?.networkState,
          readyState: target?.readyState,
          src: target?.src,
          error: target?.error?.message || "Unknown error",
        };
        console.error("Audio loading error:", errorInfo);

        // Only set error if it's a real loading issue, not a network state change
        if (target?.error) {
          setError(`Gagal memuat audio: ${target.error.message}`);
        }
      };

      // Event listener untuk lagu selesai - otomatis next track
      const handleEnded = () => {
        setCurrentTrack((prev) => (prev + 1) % playlist.length);
      };

      // Event listeners untuk progress tracking
      const handleTimeUpdate = () => {
        setCurrentTime(audioRef.current?.currentTime || 0);
      };

      const handleLoadedMetadata = () => {
        setDuration(audioRef.current?.duration || 0);
      };

      audioRef.current.addEventListener("canplay", handleCanPlay);
      audioRef.current.addEventListener("loadeddata", handleLoadedData);
      audioRef.current.addEventListener("error", handleError);
      audioRef.current.addEventListener("ended", handleEnded);
      audioRef.current.addEventListener("timeupdate", handleTimeUpdate);
      audioRef.current.addEventListener("loadedmetadata", handleLoadedMetadata);

      return () => {
        if (audioRef.current) {
          audioRef.current.removeEventListener("canplay", handleCanPlay);
          audioRef.current.removeEventListener("loadeddata", handleLoadedData);
          audioRef.current.removeEventListener("error", handleError);
          audioRef.current.removeEventListener("ended", handleEnded);
          audioRef.current.removeEventListener("timeupdate", handleTimeUpdate);
          audioRef.current.removeEventListener(
            "loadedmetadata",
            handleLoadedMetadata
          );
          audioRef.current.pause();
          audioRef.current = null;
        }
      };
    }
  }, []);

  // Load track when currentTrack changes
  useEffect(() => {
    if (audioRef.current && playlist[currentTrack]) {
      console.log(`Loading track ${currentTrack}: ${playlist[currentTrack]}`);

      // Reset states
      setIsLoaded(false);
      setError(null);
      setCurrentTime(0);
      setDuration(0);

      // Set source and load
      audioRef.current.src = playlist[currentTrack];
      audioRef.current.load();

      // Add timeout fallback for loading
      const loadTimeout = setTimeout(() => {
        if (audioRef.current && audioRef.current.readyState < 3) {
          // Less than HAVE_FUTURE_DATA
          console.warn("Audio loading timeout, trying reload");
          setError("Loading timeout - mencoba memuat ulang...");

          // Try reloading
          audioRef.current.load();

          // Set a fallback loaded state after timeout
          setTimeout(() => {
            if (audioRef.current && audioRef.current.readyState >= 1) {
              // At least HAVE_METADATA
              console.log("Fallback: Setting loaded to true after timeout");
              setIsLoaded(true);
              setError(null);
            }
          }, 1000);
        }
      }, 3000); // 3 second timeout

      return () => {
        clearTimeout(loadTimeout);
      };
    }
  }, [currentTrack]);

  // Handle play/pause
  useEffect(() => {
    if (!audioRef.current) return;

    if (isPlaying && isLoaded) {
      const playPromise = audioRef.current.play();
      if (playPromise !== undefined) {
        playPromise.catch((error) => {
          console.error("Error playing audio:", error);
          if (error.name === "NotAllowedError") {
            console.log(
              "Autoplay prevented by browser - user interaction required"
            );
            setError("Klik tombol play untuk memulai musik");
          } else {
            setError("Gagal memutar audio");
          }
        });
      }
    } else {
      // Always pause when not playing, regardless of isLoaded state
      audioRef.current.pause();
    }
  }, [isPlaying, isLoaded]);

  // Handle volume changes
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = Math.max(0, Math.min(1, volume));
    }
  }, [volume]);

  // Manual controls
  const nextTrack = useCallback(() => {
    setCurrentTrack((prev) => (prev + 1) % playlist.length);
  }, []);

  const prevTrack = useCallback(() => {
    setCurrentTrack((prev) => (prev - 1 + playlist.length) % playlist.length);
  }, []);

  const setTrack = useCallback((index: number) => {
    if (index >= 0 && index < playlist.length) {
      setCurrentTrack(index);
    }
  }, []);

  // Function to try playing with user interaction
  const tryPlay = useCallback(async () => {
    if (!audioRef.current || !isLoaded) return false;

    try {
      await audioRef.current.play();
      return true;
    } catch (error) {
      console.error("Error in tryPlay:", error);
      if ((error as Error).name === "NotAllowedError") {
        setError("Klik tombol play untuk memulai musik");
      } else {
        setError("Gagal memutar audio");
      }
      return false;
    }
  }, [isLoaded]);

  // Function to explicitly pause audio
  const pauseAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      console.log("Audio explicitly paused");
    }
  }, []);

  // Function to explicitly play audio
  const playAudio = useCallback(async () => {
    if (!audioRef.current) return false;

    try {
      await audioRef.current.play();
      console.log("Audio explicitly played");
      return true;
    } catch (error) {
      console.error("Error in playAudio:", error);
      return false;
    }
  }, []);

  // Function for auto-start with better error handling
  const autoStart = useCallback(async () => {
    if (!audioRef.current) return false;

    // Wait for audio to be ready
    if (!isLoaded) {
      console.log("Audio not ready for autostart, waiting...");
      return false;
    }

    try {
      await audioRef.current.play();
      console.log("Audio auto-started successfully");
      return true;
    } catch (error) {
      console.log("Auto-start failed (browser policy):", error);
      return false;
    }
  }, [isLoaded]);

  return {
    currentTrack,
    totalTracks: playlist.length,
    isLoaded,
    error,
    nextTrack,
    prevTrack,
    setTrack,
    tryPlay,
    pauseAudio,
    playAudio,
    autoStart,
    getCurrentTrackName: () =>
      trackTitles[currentTrack] || `Lagu ${currentTrack + 1}`,
    currentTime,
    duration,
    audioRef,
  };
};
