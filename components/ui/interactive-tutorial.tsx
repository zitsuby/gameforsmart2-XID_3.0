"use client";

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  Users, 
  Brain, 
  Trophy, 
  BarChart3, 
  Settings,
  ArrowRight,
  CheckCircle,
  Zap
} from 'lucide-react';
import { Button } from '@/components/ui/button';

interface TutorialStep {
  id: number;
  title: string;
  description: string;
  icon: React.ReactNode;
  color: string;
  preview: React.ReactNode;
  duration: number;
}

const InteractiveTutorial: React.FC = () => {
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true); // Auto-play enabled
  const [progress, setProgress] = useState(0);

  const tutorialSteps: TutorialStep[] = [
    // Step 1: Multiplayer
    {
      id: 1,
      title: "Multiplayer",
      description: "Bermain quiz bersama teman secara real-time dengan sistem sinkronisasi yang canggih",
      icon: <Users className="w-8 h-8" />,
      color: "from-blue-500 to-blue-600",
      preview: (
        <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-6 rounded-xl h-96 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-sm font-medium">Live Session</span>
            </div>
            <span className="text-sm bg-blue-500 text-white px-2 py-1 rounded-full">12 Players</span>
          </div>
          <div className="flex-1 flex flex-col justify-center">
            <div className="grid grid-cols-2 gap-3">
              {['Ahmad', 'Budi', 'Citra', 'Dina'].map((name, i) => (
                <motion.div
                  key={name}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.2 }}
                  className="bg-white p-3 rounded-lg text-sm font-medium flex items-center space-x-2 shadow-sm"
                >
                  <div className="w-8 h-8 bg-gradient-to-r from-blue-400 to-purple-400 rounded-full flex items-center justify-center text-white text-sm font-bold">
                    {name[0]}
                  </div>
                  <span>{name}</span>
                </motion.div>
              ))}
            </div>
          </div>
        </div>

      ),
      duration: 3000
    },
    // Step 2: AI
    {
      id: 2,
      title: "AI",
      description: "Generate pertanyaan quiz otomatis menggunakan AI dengan berbagai tingkat kesulitan",
      icon: <Brain className="w-8 h-8" />,
      color: "from-purple-500 to-purple-600",
      preview: (
        <div className="bg-gradient-to-br from-purple-50 to-purple-100 p-6 rounded-xl h-96 flex flex-col">
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-12 h-12 bg-gradient-to-r from-purple-500 to-pink-500 rounded-xl flex items-center justify-center shadow-lg">
              <Brain className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="font-bold text-lg">AI Generator</div>
              <div className="text-sm text-gray-600">Generating questions...</div>
            </div>
          </div>
          <div className="flex-1 flex flex-col justify-center space-y-4">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: "100%" }}
              transition={{ duration: 2, repeat: Infinity }}
              className="h-3 bg-gradient-to-r from-purple-400 to-pink-400 rounded-full shadow-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 1 }}
              className="bg-white p-4 rounded-xl shadow-sm text-center"
            >
              <div className="text-lg font-bold text-purple-600">✨ 10 Pertanyaan</div>
              <div className="text-sm text-gray-600">Berhasil dibuat!</div>
            </motion.div>
          </div>
        </div>
      ),
      duration: 3000
    },
    // Step 3: Real-time
    {
      id: 3,
      title: "Real-time",
      description: "Sistem peringkat real-time yang menampilkan skor dan ranking pemain secara langsung",
      icon: <Trophy className="w-8 h-8" />,
      color: "from-yellow-500 to-orange-500",
      preview: (
        <div className="bg-gradient-to-br from-yellow-50 to-orange-100 p-6 rounded-xl h-96 flex flex-col">
          <div className="text-center mb-6">
            <Trophy className="w-12 h-12 text-yellow-600 mx-auto mb-2" />
            <div className="font-bold text-xl">Leaderboard</div>
            <div className="text-sm text-gray-600">Live Rankings</div>
          </div>
          <div className="flex-1 flex flex-col justify-center space-y-3">
            {[
              { name: "Ahmad", score: 950, rank: 1 },
              { name: "Budi", score: 890, rank: 2 },
              { name: "Citra", score: 850, rank: 3 }
            ].map((player, i) => (
              <motion.div
                key={player.name}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.3 }}
                className={`flex items-center justify-between p-3 rounded-lg shadow-sm ${
                  i === 0 ? 'bg-gradient-to-r from-yellow-200 to-yellow-300' : 'bg-white'
                }`}
              >
                <div className="flex items-center space-x-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-bold ${
                    i === 0 ? 'bg-yellow-500' : i === 1 ? 'bg-gray-400' : 'bg-orange-400'
                  }`}>
                    {player.rank}
                  </div>
                  <span className="font-medium">{player.name}</span>
                </div>
                <span className="font-bold text-lg">{player.score}</span>
              </motion.div>
            ))}
          </div>
        </div>
      ),
      duration: 3000
    },
    // Step 4: Analytics
    {
      id: 4,
      title: "Analytics",
      description: "Dashboard analitik komprehensif untuk melacak performa dan progress pembelajaran",
      icon: <BarChart3 className="w-8 h-8" />,
      color: "from-green-500 to-emerald-500",
      preview: (
        <div className="bg-gradient-to-br from-green-50 to-emerald-100 p-6 rounded-xl h-96 flex flex-col">
          <div className="text-center mb-6">
            <BarChart3 className="w-12 h-12 text-green-600 mx-auto mb-2" />
            <div className="font-bold text-xl">Analytics Dashboard</div>
            <div className="text-sm text-gray-600">Performance Overview</div>
          </div>
          <div className="flex-1 flex flex-col justify-center space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white p-4 rounded-xl text-center shadow-sm">
                <div className="text-3xl font-bold text-green-600">85%</div>
                <div className="text-sm text-gray-600 font-medium">Accuracy</div>
              </div>
              <div className="bg-white p-4 rounded-xl text-center shadow-sm">
                <div className="text-3xl font-bold text-blue-600">127</div>
                <div className="text-sm text-gray-600 font-medium">Quizzes</div>
              </div>
            </div>
            <motion.div
              className="h-16 bg-white rounded-xl p-3 flex items-end space-x-1 shadow-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
            >
              {[40, 65, 45, 80, 60, 90, 75].map((height, i) => (
                <motion.div
                  key={i}
                  initial={{ height: 0 }}
                  animate={{ height: `${height}%` }}
                  transition={{ delay: i * 0.2 }}
                  className="bg-gradient-to-t from-green-400 to-emerald-400 rounded-sm flex-1"
                />
              ))}
            </motion.div>
          </div>
        </div>
      ),
      duration: 3000
    },
    // Step 5: Customizable
    {
      id: 5,
      title: "Customizable",
      description: "Personalisasi pengalaman quiz dengan tema, timer, dan pengaturan yang dapat disesuaikan",
      icon: <Settings className="w-8 h-8" />,
      color: "from-pink-500 to-rose-500",
      preview: (
        <div className="bg-gradient-to-br from-pink-50 to-rose-100 p-6 rounded-xl h-96 flex flex-col">
          <div className="text-center mb-6">
            <Settings className="w-12 h-12 text-pink-600 mx-auto mb-2" />
            <div className="font-bold text-xl">Customization</div>
            <div className="text-sm text-gray-600">Personal Settings</div>
          </div>
          <div className="flex-1 flex flex-col justify-center space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between bg-white p-3 rounded-lg shadow-sm">
                <span className="font-medium">Dark Mode</span>
                <motion.div
                  initial={{ x: 0 }}
                  animate={{ x: 16 }}
                  transition={{ duration: 1, repeat: Infinity, repeatType: "reverse" }}
                  className="w-12 h-6 bg-gradient-to-r from-pink-400 to-rose-400 rounded-full flex items-center p-1"
                >
                  <div className="w-4 h-4 bg-white rounded-full shadow-sm" />
                </motion.div>
              </div>
              <div className="flex items-center justify-between bg-white p-3 rounded-lg shadow-sm">
                <span className="font-medium">Timer</span>
                <div className="bg-gradient-to-r from-pink-100 to-rose-100 px-3 py-1 rounded-lg font-mono font-bold text-pink-600">30s</div>
              </div>
              <motion.div
                initial={{ scale: 0.95 }}
                animate={{ scale: 1 }}
                transition={{ duration: 0.8, repeat: Infinity, repeatType: "reverse" }}
                className="bg-gradient-to-r from-pink-400 to-rose-400 text-white p-3 rounded-lg text-center font-bold shadow-lg"
              >
                ✨ Settings Applied!
              </motion.div>
            </div>
          </div>
        </div>
      ),
      duration: 3000
    }
  ];

  useEffect(() => {
    let interval: NodeJS.Timeout;
    
    if (isPlaying) {
      interval = setInterval(() => {
        setProgress((prev) => {
          const newProgress = prev + (100 / (tutorialSteps[currentStep].duration / 100));
          
                    if (newProgress >= 100) {
                        if (currentStep < tutorialSteps.length - 1) {
              const nextStep = currentStep + 1;
              // Moving to next tutorial step
              setCurrentStep(nextStep);
              return 0;
            } else {
              // Loop back to the beginning
              // Looping back to first tutorial step
              setCurrentStep(0);
              return 0;
            }
          }
          
          return newProgress;
        });
      }, 100);
    }

    return () => clearInterval(interval);
  }, [isPlaying, currentStep, tutorialSteps]);

  const handlePlayPause = () => {
    setIsPlaying(!isPlaying);
  };

  const handleRestart = () => {
    setCurrentStep(0);
    setProgress(0);
    setIsPlaying(true);
  };

  const handleStepClick = (stepIndex: number) => {
    setCurrentStep(stepIndex);
    setProgress(0);
    setIsPlaying(false); // Stop auto-play when user manually selects a step
  };

  return (
    <div className="w-full max-w-4xl mx-auto">
      {/* Main Tutorial Display */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl overflow-hidden mb-8">

        {/* Content Area */}
        <div className="p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.5 }}
              className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center"
            >
              {/* Text Content */}
              <div className="space-y-6">
                <div className="flex items-center space-x-4">
                  <div className={`w-16 h-16 bg-gradient-to-r ${tutorialSteps[currentStep].color} rounded-2xl flex items-center justify-center text-white shadow-lg`}>
                    {tutorialSteps[currentStep].icon}
                  </div>
                  <div>
                    <h4 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                      {tutorialSteps[currentStep].title}
                    </h4>
                    <div className="flex items-center space-x-2">
                      <CheckCircle className="w-5 h-5 text-green-500" />
                      <span className="text-sm text-green-600 font-medium">Fitur Aktif</span>
                    </div>
                  </div>
                </div>
                
                <p className="text-lg text-gray-600 dark:text-gray-300 leading-relaxed">
                  {tutorialSteps[currentStep].description}
                </p>
                
                <div className="flex items-center space-x-4">
                  <Button 
                    className={`bg-gradient-to-r ${tutorialSteps[currentStep].color} text-white hover:shadow-lg transition-all duration-300`}
                  >
                    <Zap className="w-4 h-4 mr-2" />
                    Coba Fitur Ini
                  </Button>
                  <Button variant="outline" className="border-gray-300 hover:bg-gray-50">
                    Pelajari Lebih Lanjut
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </div>
              </div>

              {/* Visual Preview */}
              <div className="relative">
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.6, delay: 0.2 }}
                  className="relative z-10"
                >
                  {tutorialSteps[currentStep].preview}
                </motion.div>
                
                {/* Decorative Elements */}
                <div className={`absolute -top-4 -right-4 w-24 h-24 bg-gradient-to-r ${tutorialSteps[currentStep].color} rounded-full opacity-10`} />
                <div className={`absolute -bottom-4 -left-4 w-32 h-32 bg-gradient-to-r ${tutorialSteps[currentStep].color} rounded-full opacity-5`} />
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

             {/* Step Navigation */}
       <div className="grid grid-cols-5 gap-4" role="group" aria-label="Tutorial steps">
         {['Multiplayer', 'AI', 'Real-time', 'Analytics', 'Customizable'].map((label, index) => (
           <motion.button
             key={index}
             onClick={() => handleStepClick(index)}
             aria-label={`View ${label} tutorial step`}
             aria-pressed={index === currentStep}
             className={`p-4 rounded-xl border-2 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
               index === currentStep
                 ? `border-blue-500 bg-gradient-to-r ${tutorialSteps[index].color} text-white shadow-lg`
                 : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-md dark:bg-gray-700 dark:border-gray-600 dark:hover:border-gray-500'
             }`}
             whileHover={{ scale: 1.05 }}
             whileTap={{ scale: 0.95 }}
           >
             <div className={`w-8 h-8 mx-auto mb-2 ${
               index === currentStep ? 'text-white' : 'text-gray-600 dark:text-gray-300'
             }`}>
               {tutorialSteps[index].icon}
             </div>
             <div className={`text-sm font-medium ${
               index === currentStep ? 'text-white' : 'text-gray-700 dark:text-gray-300'
             }`}>
               {label}
             </div>
           </motion.button>
         ))}
       </div>
    </div>
  );
};

export default InteractiveTutorial;
