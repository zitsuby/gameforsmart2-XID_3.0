"use client";

import { useState, useEffect, useRef } from "react";
import { Play, Pause, SkipBack, SkipForward, Heart, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";

interface ModernMusicPlayerProps {
  isPlaying: boolean;
  onPlayPause: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onVolumeChange: (volume: number) => void;
  volume: number;
  currentTrack: number;
  totalTracks: number;
  trackName?: string;
  artistName?: string;
  coverImage?: string;
  audioRef?: React.RefObject<HTMLAudioElement | null>;
}

export function ModernMusicPlayer({
  isPlaying,
  onPlayPause,
  onNext,
  onPrevious,
  onVolumeChange,
  volume,
  currentTrack,
  totalTracks,
  trackName = "Game Music",
  artistName = "GameforSmart",
  coverImage,
  audioRef
}: ModernMusicPlayerProps) {
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Update progress
  useEffect(() => {
    if (!audioRef?.current) return;

    const audio = audioRef.current;
    
    const updateTime = () => {
      if (!isDragging) {
        setCurrentTime(audio.currentTime);
      }
    };

    const updateDuration = () => {
      setDuration(audio.duration || 0);
    };

    audio.addEventListener('timeupdate', updateTime);
    audio.addEventListener('loadedmetadata', updateDuration);
    audio.addEventListener('durationchange', updateDuration);

    return () => {
      audio.removeEventListener('timeupdate', updateTime);
      audio.removeEventListener('loadedmetadata', updateDuration);
      audio.removeEventListener('durationchange', updateDuration);
    };
  }, [audioRef, isDragging]);

  const formatTime = (time: number) => {
    if (isNaN(time)) return "0:00";
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const handleProgressChange = (value: number[]) => {
    if (!audioRef?.current) return;
    const newTime = value[0];
    setCurrentTime(newTime);
    if (!isDragging) {
      audioRef.current.currentTime = newTime;
    }
  };

  const handleProgressCommit = (value: number[]) => {
    if (!audioRef?.current) return;
    const newTime = value[0];
    audioRef.current.currentTime = newTime;
    setCurrentTime(newTime);
    setIsDragging(false);
  };

  const handleVolumeToggle = () => {
    if (isMuted) {
      setIsMuted(false);
      onVolumeChange(0.5);
    } else {
      setIsMuted(true);
      onVolumeChange(0);
    }
  };

  const getTrackTitle = () => {
    return trackName || `Lagu ${currentTrack + 1}`;
  };

  return (
    <div className="music-player fixed bottom-0 left-0 right-0 bg-white/10 backdrop-blur-xl border-t border-white/20 z-50">
      <div className="max-w-screen-xl mx-auto px-2 sm:px-4 py-2 sm:py-3">
        <div className="flex items-center gap-2 sm:gap-4">
          {/* Album Cover */}
          <div className="flex-shrink-0">
            <div className="w-10 h-10 sm:w-14 sm:h-14 bg-gradient-to-br from-purple-500 to-purple-700 rounded-lg flex items-center justify-center overflow-hidden">
              {coverImage ? (
                <img 
                  src={coverImage} 
                  alt="Album cover" 
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-6 h-6 sm:w-8 sm:h-8 bg-white/20 rounded-full flex items-center justify-center">
                  <div className="w-2 h-2 sm:w-3 sm:h-3 bg-white rounded-full"></div>
                </div>
              )}
            </div>
          </div>

          {/* Track Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <div className="min-w-0 flex-1">
                <h3 className="text-gray-800 font-semibold text-xs sm:text-sm truncate">
                  {getTrackTitle()}
                </h3>
                <p className="text-gray-600 text-xs truncate hidden sm:block">
                  {artistName}
                </p>
              </div>

              {/* Heart Icon - Hidden on mobile */}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsLiked(!isLiked)}
                className="text-gray-600 hover:text-gray-800 hover:bg-gray-200/20 h-6 w-6 sm:h-8 sm:w-8 p-0 ml-1 sm:ml-2 hidden sm:flex"
              >
                <Heart 
                  className={`w-3 h-3 sm:w-4 sm:h-4 ${isLiked ? 'fill-red-500 text-red-500' : ''}`} 
                />
              </Button>
            </div>

            {/* Progress Bar */}
            <div className="flex items-center gap-1 sm:gap-2 mt-1 sm:mt-2">
              <span className="text-xs text-gray-600 w-8 sm:w-10 text-right">
                {formatTime(currentTime)}
              </span>
              <div className="flex-1">
                <Slider
                  value={[currentTime]}
                  max={duration || 100}
                  step={1}
                  onValueChange={handleProgressChange}
                  onValueCommit={handleProgressCommit}
                  onPointerDown={() => setIsDragging(true)}
                  className="w-full"
                />
              </div>
              <span className="text-xs text-gray-600 w-8 sm:w-10">
                {formatTime(duration)}
              </span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-1 sm:gap-2">
            {/* Previous */}
            <Button
              variant="ghost"
              size="sm"
              onClick={onPrevious}
              aria-label="Previous track"
              className="text-gray-600 hover:text-gray-800 hover:bg-gray-200/20 h-6 w-6 sm:h-8 sm:w-8 p-0"
            >
              <SkipBack className="w-3 h-3 sm:w-4 sm:h-4" aria-hidden="true" />
            </Button>

            {/* Play/Pause */}
            <Button
              variant="ghost"
              size="sm"
              onClick={onPlayPause}
              aria-label={isPlaying ? "Pause music" : "Play music"}
              className="text-gray-800 hover:bg-gray-200/30 h-8 w-8 sm:h-10 sm:w-10 p-0 bg-gray-200/10"
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
              ) : (
                <Play className="w-4 h-4 sm:w-5 sm:h-5 ml-0.5" aria-hidden="true" />
              )}
            </Button>

            {/* Next */}
            <Button
              variant="ghost"
              size="sm"
              onClick={onNext}
              aria-label="Next track"
              className="text-gray-600 hover:text-gray-800 hover:bg-gray-200/20 h-6 w-6 sm:h-8 sm:w-8 p-0"
            >
              <SkipForward className="w-3 h-3 sm:w-4 sm:h-4" aria-hidden="true" />
            </Button>
          </div>

          {/* Volume Control - Hidden on mobile */}
          <div className="hidden sm:flex items-center gap-2 ml-2 sm:ml-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleVolumeToggle}
              aria-label={isMuted || volume === 0 ? "Unmute" : "Mute"}
              className="text-gray-600 hover:text-gray-800 hover:bg-gray-200/20 h-6 w-6 sm:h-8 sm:w-8 p-0"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-3 h-3 sm:w-4 sm:h-4" aria-hidden="true" />
              ) : (
                <Volume2 className="w-3 h-3 sm:w-4 sm:h-4" aria-hidden="true" />
              )}
            </Button>
            <div className="w-16 sm:w-20">
              <Slider
                value={[isMuted ? 0 : volume * 100]}
                max={100}
                step={1}
                onValueChange={(value) => {
                  const newVolume = value[0] / 100;
                  onVolumeChange(newVolume);
                  setIsMuted(newVolume === 0);
                }}
                className="w-full"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
