"use client";

import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Code, Database, Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import Image from "next/image";

export default function APIPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-sm border-b border-slate-200">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            {/* Logo */}
            <div className="flex items-center justify-center h-10 w-auto">
              <Image
                src="/images/gameforsmartlogo.png"
                alt="GameForSmart Logo"
                width={128}
                height={128}
                className="w-full h-full object-contain"
              />
            </div>

            {/* Page Title */}
            <div className="absolute hidden md:block left-1/2 transform -translate-x-1/2">
              <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-indigo-600 bg-clip-text text-transparent">
                API Documentation
              </h1>
            </div>

            {/* Back Button */}
            <Button
              onClick={() => router.push("/")}
              className="bg-gradient-to-r from-blue-500 to-purple-600 text-white hover:from-blue-600 hover:to-purple-700 shadow-md hover:shadow-lg transition-all duration-300 text-xs px-3 py-2"
              size="sm"
            >
              <ArrowLeft className="w-4 h-4 mr-1" />
              <span>Back</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center min-h-[calc(100vh-80px)]">
        <div className="text-center space-y-8 px-4">
          {/* Coming Soon Animation */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="space-y-4"
          >
            {/* Main Title */}
            <motion.h1
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 1, delay: 0.2 }}
              className="text-6xl md:text-8xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-indigo-600 bg-clip-text text-transparent pb-2"
            >
              Coming Soon
            </motion.h1>

            {/* Subtitle */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.4 }}
              className="space-y-2"
            >
              <h2 className="text-2xl md:text-3xl font-semibold text-slate-700">
                API Documentation
              </h2>
              <p className="text-lg text-slate-500 max-w-md mx-auto">
                Comprehensive API documentation and developer resources are on
                the way!
              </p>
            </motion.div>

            {/* API Features Preview */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.6 }}
              className="flex justify-center items-center space-x-6 mt-8"
            >
              {/* Code Icon */}
              <motion.div
                animate={{
                  y: [0, -8, 0],
                }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                className="flex flex-col items-center space-y-2"
              >
                <div className="w-12 h-12 rounded-lg bg-gradient-to-r from-blue-500/20 to-purple-500/20 flex items-center justify-center border border-blue-300/30">
                  <Code className="w-6 h-6 text-blue-600" />
                </div>
                <span className="text-xs text-slate-500 font-medium">
                  REST API
                </span>
              </motion.div>

              {/* Database Icon */}
              <motion.div
                animate={{
                  y: [0, -8, 0],
                }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                  ease: "easeInOut",
                  delay: 0.3,
                }}
                className="flex flex-col items-center space-y-2"
              >
                <div className="w-12 h-12 rounded-lg bg-gradient-to-r from-green-500/20 to-teal-500/20 flex items-center justify-center border border-green-300/30">
                  <Database className="w-6 h-6 text-green-600" />
                </div>
                <span className="text-xs text-slate-500 font-medium">
                  Database
                </span>
              </motion.div>

              {/* Performance Icon */}
              <motion.div
                animate={{
                  y: [0, -8, 0],
                }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                  ease: "easeInOut",
                  delay: 0.6,
                }}
                className="flex flex-col items-center space-y-2"
              >
                <div className="w-12 h-12 rounded-lg bg-gradient-to-r from-yellow-500/20 to-orange-500/20 flex items-center justify-center border border-yellow-300/30">
                  <Zap className="w-6 h-6 text-yellow-600" />
                </div>
                <span className="text-xs text-slate-500 font-medium">
                  Real-time
                </span>
              </motion.div>
            </motion.div>

            {/* Decorative Element */}
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 1, delay: 0.8 }}
              className="flex justify-center pt-6"
            >
              <div className="relative">
                {/* Animated Circle */}
                <motion.div
                  animate={{
                    rotate: 360,
                    scale: [1, 1.1, 1],
                  }}
                  transition={{
                    rotate: { duration: 20, repeat: Infinity, ease: "linear" },
                    scale: { duration: 3, repeat: Infinity, ease: "easeInOut" },
                  }}
                  className="w-24 h-24 rounded-full bg-gradient-to-r from-blue-400/20 to-purple-400/20 border-2 border-blue-300/30"
                />

                {/* Inner Dot */}
                <motion.div
                  animate={{ scale: [1, 1.3, 1] }}
                  transition={{
                    duration: 2,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                  className="absolute inset-0 m-auto w-6 h-6 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 shadow-lg"
                />
              </div>
            </motion.div>
          </motion.div>

          {/* Background Decorative Elements */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {/* Floating Shapes */}
            <motion.div
              animate={{
                y: [0, -20, 0],
                opacity: [0.3, 0.6, 0.3],
              }}
              transition={{
                duration: 4,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="absolute top-1/4 left-1/4 w-32 h-32 rounded-full bg-gradient-to-r from-blue-200/20 to-purple-200/20 blur-xl"
            />

            <motion.div
              animate={{
                y: [0, 30, 0],
                opacity: [0.2, 0.5, 0.2],
              }}
              transition={{
                duration: 5,
                repeat: Infinity,
                ease: "easeInOut",
                delay: 1,
              }}
              className="absolute bottom-1/4 right-1/4 w-24 h-24 rounded-full bg-gradient-to-r from-indigo-200/20 to-blue-200/20 blur-xl"
            />

            <motion.div
              animate={{
                y: [0, -15, 0],
                opacity: [0.25, 0.4, 0.25],
              }}
              transition={{
                duration: 6,
                repeat: Infinity,
                ease: "easeInOut",
                delay: 2,
              }}
              className="absolute top-1/2 right-1/3 w-20 h-20 rounded-full bg-gradient-to-r from-purple-200/20 to-indigo-200/20 blur-xl"
            />

            {/* Additional API-themed decorative elements */}
            <motion.div
              animate={{
                rotate: [0, 360],
                opacity: [0.1, 0.3, 0.1],
              }}
              transition={{
                rotate: { duration: 15, repeat: Infinity, ease: "linear" },
                opacity: { duration: 4, repeat: Infinity, ease: "easeInOut" },
              }}
              className="absolute top-1/3 right-1/5 w-16 h-16 rounded-lg bg-gradient-to-r from-green-200/20 to-teal-200/20 blur-lg"
            />

            <motion.div
              animate={{
                scale: [1, 1.2, 1],
                opacity: [0.2, 0.4, 0.2],
              }}
              transition={{
                duration: 3,
                repeat: Infinity,
                ease: "easeInOut",
                delay: 1.5,
              }}
              className="absolute bottom-1/3 left-1/5 w-12 h-12 rounded-full bg-gradient-to-r from-yellow-200/20 to-orange-200/20 blur-lg"
            />
          </div>
        </div>
      </main>
    </div>
  );
}
