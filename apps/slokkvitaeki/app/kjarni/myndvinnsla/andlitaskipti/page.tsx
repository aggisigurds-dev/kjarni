import type { Metadata } from 'next';
import { FaceSwapEditor } from './swap-editor';

export const metadata: Metadata = {
  title: 'Andlitaskipti | Kjarni',
  description: 'Settu andlit úr einni ljósmynd á aðra beint í vafranum.',
};

export default function FaceSwapPage() {
  return <FaceSwapEditor />;
}
