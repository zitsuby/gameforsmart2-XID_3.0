"use client";

import React, { useState, useRef, useCallback, useEffect, createContext, useContext } from "react";
import ReactCrop, { type Crop, type PixelCrop } from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Check, RotateCcw } from "lucide-react";

interface ImageCropContextType {
  file: File | null;
  crop: Crop | undefined;
  completedCrop: PixelCrop | undefined;
  aspect: number;
  circularCrop: boolean;
  maxImageSize: number;
  setCrop: (crop: Crop | undefined) => void;
  setCompletedCrop: (crop: PixelCrop | undefined) => void;
  handleApply: () => void;
  handleReset: () => void;
  imgRef: React.RefObject<HTMLImageElement>;
  onCrop?: (croppedImageUrl: string, croppedFile: File) => void;
  onChange?: (crop: Crop | undefined) => void;
  onComplete?: (crop: PixelCrop | undefined) => void;
}

const ImageCropContext = createContext<ImageCropContextType | null>(null);

const useImageCropContext = () => {
  const context = useContext(ImageCropContext);
  if (!context) {
    throw new Error("Image crop components must be used within ImageCrop");
  }
  return context;
};

interface ImageCropProps {
  file: File;
  aspect?: number;
  circularCrop?: boolean;
  maxImageSize?: number;
  onCrop?: (croppedImageUrl: string, croppedFile: File) => void;
  onChange?: (crop: Crop | undefined) => void;
  onComplete?: (crop: PixelCrop | undefined) => void;
  children: React.ReactNode;
}

export function ImageCrop({
  file,
  aspect = 1,
  circularCrop = false,
  maxImageSize = 1024 * 1024,
  onCrop,
  onChange,
  onComplete,
  children,
}: ImageCropProps) {
  const [crop, setCrop] = useState<Crop | undefined>();
  const [completedCrop, setCompletedCrop] = useState<PixelCrop | undefined>();
  const imgRef = useRef<HTMLImageElement>(null);

  const handleApply = useCallback(() => {
    if (!completedCrop || !imgRef.current) return;

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const scaleX = imgRef.current.naturalWidth / imgRef.current.width;
    const scaleY = imgRef.current.naturalHeight / imgRef.current.height;

    canvas.width = completedCrop.width;
    canvas.height = completedCrop.height;

    ctx.drawImage(
      imgRef.current,
      completedCrop.x * scaleX,
      completedCrop.y * scaleY,
      completedCrop.width * scaleX,
      completedCrop.height * scaleY,
      0,
      0,
      completedCrop.width,
      completedCrop.height
    );

    canvas.toBlob(
      (blob) => {
        if (!blob) return;

        // Check file size
        if (blob.size > maxImageSize) {
          // Resize if too large
          const targetSize = Math.sqrt(maxImageSize / blob.size);
          const resizedCanvas = document.createElement("canvas");
          const resizedCtx = resizedCanvas.getContext("2d");
          
          if (!resizedCtx) return;

          resizedCanvas.width = completedCrop.width * targetSize;
          resizedCanvas.height = completedCrop.height * targetSize;

          resizedCtx.drawImage(
            canvas,
            0,
            0,
            completedCrop.width,
            completedCrop.height,
            0,
            0,
            resizedCanvas.width,
            resizedCanvas.height
          );

          resizedCanvas.toBlob(
            (resizedBlob) => {
              if (!resizedBlob) return;
              // Return blob directly instead of URL
              const file = new File([resizedBlob], "avatar.jpg", { type: "image/jpeg" });
              const url = URL.createObjectURL(resizedBlob);
              onCrop?.(url, file);
            },
            "image/jpeg",
            0.9
          );
        } else {
          // Return blob directly instead of URL
          const file = new File([blob], "avatar.jpg", { type: "image/jpeg" });
          const url = URL.createObjectURL(blob);
          onCrop?.(url, file);
        }
      },
      "image/jpeg",
      0.95
    );
  }, [completedCrop, maxImageSize, onCrop]);

  const handleReset = useCallback(() => {
    setCrop(undefined);
    setCompletedCrop(undefined);
  }, []);

  const handleCropChange = useCallback(
    (crop: Crop | undefined) => {
      setCrop(crop);
      onChange?.(crop);
    },
    [onChange]
  );

  const handleCropComplete = useCallback(
    (crop: PixelCrop | undefined) => {
      setCompletedCrop(crop);
      onComplete?.(crop);
    },
    [onComplete]
  );

  return (
    <ImageCropContext.Provider
      value={{
        file,
        crop,
        completedCrop,
        aspect,
        circularCrop,
        maxImageSize,
        setCrop: handleCropChange,
        setCompletedCrop: handleCropComplete,
        handleApply,
        handleReset,
        imgRef,
        onCrop,
        onChange,
        onComplete,
      }}
    >
      {children}
    </ImageCropContext.Provider>
  );
}

interface ImageCropContentProps {
  className?: string;
}

export function ImageCropContent({ className }: ImageCropContentProps) {
  const { file, crop, setCrop, setCompletedCrop, aspect, circularCrop, imgRef } =
    useImageCropContext();
  const [imgSrc, setImgSrc] = useState<string>("");

  useEffect(() => {
    if (!file) return;

    const reader = new FileReader();
    reader.addEventListener("load", () => {
      setImgSrc(reader.result?.toString() || "");
    });
    reader.readAsDataURL(file);
  }, [file]);

  const onImageLoad = useCallback(
    (e: React.SyntheticEvent<HTMLImageElement>) => {
      const { width, height } = e.currentTarget;
      const crop: Crop = {
        unit: "%",
        x: 10,
        y: 10,
        width: 80,
        height: 80,
      };
      setCrop(crop);
    },
    [setCrop]
  );

  return (
    <div className={cn("w-full", className)}>
      {imgSrc && (
        <ReactCrop
          crop={crop}
          onChange={(c) => setCrop(c)}
          onComplete={(c) => setCompletedCrop(c)}
          aspect={aspect}
          circularCrop={circularCrop}
          className="max-w-full"
        >
          <img
            ref={imgRef}
            alt="Crop me"
            src={imgSrc}
            onLoad={onImageLoad}
            className="max-w-full h-auto"
          />
        </ReactCrop>
      )}
    </div>
  );
}

interface ImageCropApplyProps {
  children?: React.ReactNode;
  className?: string;
}

export function ImageCropApply({ children, className }: ImageCropApplyProps) {
  const { handleApply, completedCrop } = useImageCropContext();

  return (
    <Button
      onClick={handleApply}
      disabled={!completedCrop}
      className={cn("bg-blue-600 hover:bg-blue-700", className)}
      type="button"
    >
      {children || (
        <>
          <Check className="w-4 h-4 mr-2" />
          Apply Crop
        </>
      )}
    </Button>
  );
}

interface ImageCropResetProps {
  children?: React.ReactNode;
  className?: string;
}

export function ImageCropReset({ children, className }: ImageCropResetProps) {
  const { handleReset } = useImageCropContext();

  return (
    <Button
      onClick={handleReset}
      variant="outline"
      className={className}
      type="button"
    >
      {children || (
        <>
          <RotateCcw className="w-4 h-4 mr-2" />
          Reset
        </>
      )}
    </Button>
  );
}

