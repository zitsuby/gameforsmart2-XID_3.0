"use client";

import Carousel from "@/components/ui/carousel";
import { motion } from "framer-motion";
import { AnimatedElement } from "@/components/ui/animated-element";

export default function CarouselDemo() {
  const slideData = [
    {
      title: "Interactive Learning",
      button: "Start Learning",
      src: "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?q=80&w=3542&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    },
    {
      title: "Quiz Mastery",
      button: "Create Quiz",
      src: "https://images.unsplash.com/photo-1434030216411-0b793f4b4173?q=80&w=3540&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    },
    {
      title: "Real-time Competition",
      button: "Join Game",
      src: "https://images.unsplash.com/photo-1556075798-4825dfaaf498?q=80&w=3552&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    },
    {
      title: "AI-Powered Questions",
      button: "Explore AI",
      src: "https://images.unsplash.com/photo-1485827404703-89b55fcc595e?q=80&w=3540&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    },
  ];
  
  return (
    <section className="py-24 bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 relative overflow-hidden">
      {/* Floating Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div
          className="absolute top-20 left-10 w-40 h-40 bg-blue-500/10 rounded-full blur-3xl"
          animate={{ 
            y: [0, -30, 0],
            scale: [1, 1.2, 1]
          }}
          transition={{ 
            duration: 8,
            repeat: Infinity,
            ease: "easeInOut"
          }}
        />
        <motion.div
          className="absolute top-1/2 right-20 w-60 h-60 bg-purple-500/10 rounded-full blur-3xl"
          animate={{ 
            y: [0, 40, 0],
            x: [0, -20, 0],
            scale: [1, 0.8, 1]
          }}
          transition={{ 
            duration: 10,
            repeat: Infinity,
            ease: "easeInOut"
          }}
        />
        <motion.div
          className="absolute bottom-20 left-1/4 w-48 h-48 bg-green-500/10 rounded-full blur-3xl"
          animate={{ 
            y: [0, -25, 0],
            x: [0, 25, 0]
          }}
          transition={{ 
            duration: 7,
            repeat: Infinity,
            ease: "easeInOut"
          }}
        />
      </div>

      <div className="container mx-auto px-4 relative z-10">
        {/* Header */}
        <AnimatedElement preset="fadeInUp" className="text-center mb-16">
          <motion.h2 
            className="text-4xl md:text-5xl font-bold mb-6"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
          >
            Experience{" "}
            <span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              Interactive
            </span>{" "}
            Learning
          </motion.h2>
          <motion.p 
            className="text-xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
          >
            Discover powerful features designed to enhance your learning and teaching experience
          </motion.p>
        </AnimatedElement>

        {/* Carousel */}
        <AnimatedElement preset="fadeIn" delay={0.6}>
          <div className="relative overflow-hidden w-full h-full">
            <Carousel slides={slideData} />
          </div>
        </AnimatedElement>

        {/* Bottom CTA */}
        <AnimatedElement preset="fadeInUp" delay={1} className="text-center mt-20">
          <motion.div
            className="inline-flex items-center gap-8"
            whileHover={{ scale: 1.02 }}
            transition={{ type: "spring", stiffness: 400, damping: 20 }}
          >
            <div className="text-center">
              <div className="text-3xl font-bold text-blue-600 mb-1">500+</div>
              <div className="text-sm text-gray-600 dark:text-gray-400">Active Users</div>
            </div>
            <div className="w-px h-12 bg-gray-300 dark:bg-gray-600"></div>
            <div className="text-center">
              <div className="text-3xl font-bold text-purple-600 mb-1">1000+</div>
              <div className="text-sm text-gray-600 dark:text-gray-400">Quizzes Created</div>
            </div>
            <div className="w-px h-12 bg-gray-300 dark:bg-gray-600"></div>
            <div className="text-center">
              <div className="text-3xl font-bold text-green-600 mb-1">5000+</div>
              <div className="text-sm text-gray-600 dark:text-gray-400">Games Played</div>
            </div>
          </motion.div>
        </AnimatedElement>
      </div>
    </section>
  );
}


