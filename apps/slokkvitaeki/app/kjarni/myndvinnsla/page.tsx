import type { Metadata } from 'next';
import { PhotoEditor } from './photo-editor';

export const metadata: Metadata = {
  title: 'Myndvinnsla | Kjarni',
  description: 'Mótaðu andlit og líkama í myndum beint í vafranum.',
};

export default function PhotoEditorPage() {
  return <PhotoEditor />;
}
