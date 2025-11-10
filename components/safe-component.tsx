"use client";

import React from "react";

interface SafeComponentProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

// Simple error boundary wrapper component
export class SafeComponent extends React.Component<
  SafeComponentProps,
  { hasError: boolean }
> {
  constructor(props: SafeComponentProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("SafeComponent caught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback || (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-600">Something went wrong. Please refresh the page.</p>
          </div>
        )
      );
    }

    return this.props.children;
  }
}

