"use client";

import { ArrowLeft } from "lucide-react";
import React from "react";

interface BackButtonProps {
    onClick?: () => void;
  }

export default function BackButton({onClick}: BackButtonProps) {
    return (
        <button onClick={onClick} className="flex items-center px-4 py-2 rounded-lg hover:bg-gray-100 text-gray-600 hover:text-white">
            <ArrowLeft className="w-6 h-6 sm:mr-1" />
            <span className="hidden sm:block text-sm font-medium">Back</span>
        </button>
    );
}
