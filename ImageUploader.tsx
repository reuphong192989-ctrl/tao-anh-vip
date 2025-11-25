
import React, { useRef } from 'react';

interface ImageUploaderProps {
  onImageUpload: (file: File) => void;
  imagePreviewUrl?: string;
  label: string;
  id: string;
  characterName?: string;
  onNameChange?: (newName: string) => void;
  isCharacter?: boolean;
}

const PlusIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
    </svg>
);


export const ImageUploader: React.FC<ImageUploaderProps> = ({ 
    onImageUpload, 
    imagePreviewUrl, 
    label, 
    id,
    characterName,
    onNameChange,
    isCharacter = false
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      onImageUpload(event.target.files[0]);
    }
  };

  const handleClick = () => {
    inputRef.current?.click();
  };

  return (
    <div className="flex flex-col items-center w-full">
        <input
            type="file"
            accept="image/*"
            ref={inputRef}
            onChange={handleFileChange}
            className="hidden"
            id={id}
        />
        <div
            onClick={handleClick}
            className="w-full h-40 bg-gray-700/50 border-2 border-dashed border-gray-600 rounded-lg flex items-center justify-center cursor-pointer hover:bg-gray-700 hover:border-indigo-500 transition-all duration-300 relative overflow-hidden group"
        >
            {imagePreviewUrl ? (
                <>
                    <img src={imagePreviewUrl} alt="Preview" className="h-full w-full object-cover" />
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <span className="text-white text-sm font-semibold">Thay đổi ảnh</span>
                    </div>
                </>
            ) : (
                <div className="text-center p-2">
                    <PlusIcon />
                    <p className="mt-2 text-xs text-gray-400">{label}</p>
                </div>
            )}
        </div>
        
        {isCharacter && onNameChange && (
            <div className="mt-2 w-full">
                <input 
                    type="text" 
                    value={characterName}
                    onChange={(e) => onNameChange(e.target.value)}
                    placeholder="Tên nhân vật..."
                    className="w-full bg-gray-700 text-white text-sm px-2 py-1 rounded border border-gray-600 focus:border-indigo-500 focus:outline-none"
                    title="Đặt tên nhân vật để AI nhận diện trong câu lệnh"
                />
            </div>
        )}
    </div>
  );
};
