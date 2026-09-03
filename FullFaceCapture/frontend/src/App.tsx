import { useState } from 'react';
import { FaceCapturePage } from './pages/FaceCapturePage';
import { GalleryPage } from './pages/GalleryPage';

export function App() {
  const [currentPage, setCurrentPage] = useState<'camera' | 'gallery'>('camera');

  return (
    <div className="w-full h-full min-h-screen bg-black font-sans select-none overflow-hidden">
      {currentPage === 'camera' ? (
        <FaceCapturePage onOpenGallery={() => setCurrentPage('gallery')} />
      ) : (
        <GalleryPage onBackToCamera={() => setCurrentPage('camera')} />
      )}
    </div>
  );
}

export default App;
