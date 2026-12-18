'use client';

/** 3Dwork homepage. Load the project tools and 3D views when their section opens. */

import dynamic from 'next/dynamic';
import { useRef, useState } from 'react';
import { ArrowUpRight, Boxes, ChevronDown, Cloud, FolderOpen, Grid2X2, Library, PencilRuler, Plus, Upload } from 'lucide-react';
import { toast } from 'sonner';
import type { Favorite } from '@/lib/3dwork/favorites';
import { isPartFile, PART_FILE_ACCEPT } from '@/lib/3dwork/import-part';
import { buildBoard } from '@/lib/3dwork/parts-library';
import { classifyPart, type Project } from '@/lib/3dwork/project';
import { rememberOpenProject, saveGeometry, saveProject } from '@/lib/3dwork/storage';
import { CloudPicker } from './cloud-picker';
import { KitBoard } from './kit-board';
import './ragnarok/theme.css';
import { RecentBuilds } from './recent-builds';
import { LABEL, PANEL } from './ui';

const DriveBrowser = dynamic(
  () => import('./drive-browser').then((mod) => ({ default: mod.DriveBrowser })),
  { ssr: false }
);

// Draws its pictures with three.js, so it loads on the client only.
const PartsLibrary = dynamic(
  () => import('./parts-library').then((mod) => ({ default: mod.PartsLibrary })),
  { ssr: false, loading: () => <div className={`${PANEL} h-full p-4 text-sm text-slate-500`}>Opna Partasafnið…</div> }
);

// The assembled picture is drawn with three.js too.
const CollectionsView = dynamic(
  () => import('./collections-view').then((mod) => ({ default: mod.CollectionsView })),
  { ssr: false, loading: () => <div className={`${PANEL} p-4 text-sm text-slate-500`}>Opna Söfn…</div> }
);

const Workbench = dynamic(() => import('./workbench').then((mod) => ({ default: mod.Workbench })), {
  ssr: false,
  loading: () => (
    <div className="flex h-dvh items-center justify-center bg-slate-200 text-sm text-slate-600">
      Starting the 3D bench…
    </div>
  ),
});

export type PendingImport = {
  files: File[];
  tags: Record<string, { slotId: string; kitId: string }>;
};

type Engine = null | 'bench' | 'sketch';

const SECTIONS = [
  { id: 'projects', label: 'Verkefni', Icon: FolderOpen },
  { id: 'collections', label: 'Söfn', Icon: Grid2X2 },
  { id: 'library', label: 'Partasafn', Icon: Library },
] as const;
type Section = (typeof SECTIONS)[number]['id'];

export function KitsHome() {
  const [section, setSection] = useState<Section>('projects');
  const [engine, setEngine] = useState<Engine>(null);
  const [pending, setPending] = useState<PendingImport | null>(null);
  const [pendingCloudId, setPendingCloudId] = useState<string | null>(null);
  const [startFresh, setStartFresh] = useState(false);
  const [libraryEdit, setLibraryEdit] = useState<{ favoriteId: string; name: string; projectId: string } | null>(null);
  const [showDrive, setShowDrive] = useState(false);
  const [showCloud, setShowCloud] = useState(false);
  const [showKits, setShowKits] = useState(false);
  // Bumped on the way back from the bench, so the projects and the library are read again.
  const [visit, setVisit] = useState(0);
  const importInput = useRef<HTMLInputElement | null>(null);

  const goHome = () => {
    setEngine(null);
    setPending(null);
    setPendingCloudId(null);
    setStartFresh(false);
    setLibraryEdit(null);
    setVisit((value) => value + 1);
  };

  /** A board made in the Partasafn: kept on this computer, then opened on the bench, which saves it to Supabase. */
  const openBoard = async (board: { project: Project; geometries: Map<string, Float32Array> }) => {
    for (const [id, soup] of board.geometries) await saveGeometry(id, soup);
    await saveProject(board.project, board.project.updatedAt);
    rememberOpenProject(board.project.id);
    toast.success(`Opna „${board.project.name}“ með ${board.project.parts.length} pörtum.`);
    setEngine('bench');
  };

  /** Gallery: one saved part on a scratch board, to change on the bench and save back to the library. */
  const editPart = async (favorite: Favorite, soup: Float32Array) => {
    const board = buildBoard(favorite.name, [
      {
        name: favorite.name,
        color: favorite.color,
        finishId: favorite.finishId,
        materialId: favorite.materialId,
        thumbnail: favorite.thumbnail,
        soup,
      },
    ]);
    for (const [id, part] of board.geometries) await saveGeometry(id, part);
    await saveProject(board.project, board.project.updatedAt);
    rememberOpenProject(board.project.id);
    setLibraryEdit({ favoriteId: favorite.id, name: favorite.name, projectId: board.project.id });
    setEngine('bench');
  };

  /** Part files into a new build on the bench. */
  const importToNewBuild = (files: File[]) => {
    const parts = files.filter((file) => isPartFile(file.name));
    if (parts.length === 0) {
      toast.error('Veldu STL- eða 3MF-skrár.');
      return;
    }
    const tags: PendingImport['tags'] = {};
    for (const file of parts) tags[file.name] = classifyPart(file.name);
    setPending({ files: parts, tags });
    setStartFresh(true);
    setEngine('bench');
  };

  if (engine) {
    return (
      <Workbench
        initialWorkspace={engine}
        pendingImport={pending}
        pendingCloudId={pendingCloudId}
        onPendingConsumed={() => setPending(null)}
        startFresh={startFresh}
        libraryEdit={libraryEdit}
        onExit={goHome}
      />
    );
  }

  return (
    <div className="wb-theme wb-dashboard h-dvh overflow-y-auto bg-[var(--wb-ground)] text-[var(--wb-ink)]">
      <header className="border-b border-[#4f4330] bg-[#181a1d] text-[#f5f0e6]">
        <div className="relative isolate mx-auto max-w-6xl overflow-hidden px-4 pt-5 sm:px-8 sm:pt-8">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 -z-10 w-2/3 opacity-35 [mask-image:linear-gradient(to_right,transparent,black)]"
            style={{ backgroundImage: 'linear-gradient(#785f39 1px, transparent 1px), linear-gradient(90deg, #785f39 1px, transparent 1px)', backgroundSize: '32px 32px' }}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-xl border border-[#675437] bg-[#27231d] text-[#e8c784]">
                <Boxes className="size-5" aria-hidden />
              </span>
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">3Dwork</h1>
            </div>
            <button
              type="button"
              onClick={() => setEngine('bench')}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 text-sm font-semibold hover:bg-white/10"
            >
              Vinnuborð <ArrowUpRight className="size-4 text-[#e5bd75]" aria-hidden />
            </button>
          </div>

          <nav aria-label="Svæði í 3Dwork" className="mt-4 grid grid-cols-3 gap-1.5 sm:mt-6 sm:flex">
            {SECTIONS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={section === id}
                onClick={() => setSection(id)}
                className={'flex min-h-12 items-center justify-center gap-1.5 rounded-t-xl border border-b-0 px-2 text-sm font-semibold sm:px-5 ' +
                  (section === id ? 'border-[#675437] bg-[#2a2721] text-[#f0ce90]' : 'border-transparent text-[#d8cdbb] hover:bg-white/10 hover:text-white')}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-5 sm:gap-5 sm:px-8 sm:py-6">
        {section === 'projects' && (
          <>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => {
                  setStartFresh(true);
                  setEngine('bench');
                }}
                className="col-span-2 flex min-h-[4.5rem] items-center gap-3 rounded-2xl bg-[#e5bd75] p-3 text-left text-[#221a0f] hover:bg-[#f0cc8f] sm:col-span-1"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#322617] text-[#f0ce90]"><Plus className="size-5" aria-hidden /></span>
                <span className="text-sm font-semibold">Nýtt verkefni</span>
              </button>
              <button
                type="button"
                onClick={() => importInput.current?.click()}
                className="flex min-h-[4.5rem] min-w-0 items-center gap-2 rounded-2xl border border-[var(--wb-panel-border)] bg-[var(--wb-panel)] p-2.5 text-left hover:border-[#ae8950] sm:gap-3 sm:p-3"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#342b20] text-[#e5bd75]"><Upload className="size-4" aria-hidden /></span>
                <span className="min-w-0 text-sm leading-snug font-semibold">Flytja inn<span className="block text-xs font-medium text-[var(--wb-ink-mute)]">STL eða 3MF</span></span>
              </button>
              <button
                type="button"
                onClick={() => setEngine('sketch')}
                className="flex min-h-[4.5rem] min-w-0 items-center gap-2 rounded-2xl border border-[var(--wb-panel-border)] bg-[var(--wb-panel)] p-2.5 text-left hover:border-[#ae8950] sm:gap-3 sm:p-3"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#342b20] text-[#e5bd75]"><PencilRuler className="size-4" aria-hidden /></span>
                <span className="min-w-0 text-sm leading-snug font-semibold">2D skissa</span>
              </button>
            </div>
            <input
              ref={importInput}
              type="file"
              accept={PART_FILE_ACCEPT}
              multiple
              className="hidden"
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []);
                event.target.value = '';
                importToNewBuild(files);
              }}
            />
            <section aria-label="Vistað á vinnuborðum" className="rounded-2xl border border-[var(--wb-panel-border)] bg-[var(--wb-panel)] p-3 sm:p-5">
              <div className="mb-2 flex justify-end">
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--wb-tool-border)] px-3 text-sm font-semibold hover:bg-[var(--wb-tool-hover)]"
                  onClick={() => setShowCloud(true)}
                >
                  <Cloud className="size-4 text-[#e5bd75]" aria-hidden /> Öll verkefni
                </button>
              </div>
              <RecentBuilds
                key={visit}
                onOpen={(entry) => {
                  if (entry.local) rememberOpenProject(entry.id);
                  else setPendingCloudId(entry.id);
                  setEngine('bench');
                }}
              />
            </section>
          </>
        )}

        {section === 'collections' && <CollectionsView key={visit} onEditPart={editPart} />}

        {section === 'library' && (
          <>
            <div className="min-w-0 md:h-[calc(100dvh-12rem)] md:min-h-[520px]">
              <PartsLibrary
                key={visit}
                open
                layout="page"
                onClose={() => undefined}
                onOpenBoard={openBoard}
                onEditPart={editPart}
              />
            </div>
            <div className={PANEL}>
              <button
                type="button"
                onClick={() => setShowKits((value) => !value)}
                className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left"
                aria-expanded={showKits}
              >
                <span className={LABEL + ' flex-1'}>Partar úr Drive</span>
                <ChevronDown className={'h-4 w-4 text-slate-500 transition-transform ' + (showKits ? 'rotate-180' : '')} />
              </button>
              {showKits && (
                <div className="h-[70dvh] border-t border-slate-200">
                  <KitBoard
                    driveOpen={showDrive}
                    onConnectDrive={() => setShowDrive(true)}
                    onOpenIn3dwork={(files, tags) => {
                      setPending({ files, tags });
                      setEngine('bench');
                    }}
                  />
                </div>
              )}
            </div>
          </>
        )}
      </main>

      <CloudPicker
        open={showCloud}
        onClose={() => setShowCloud(false)}
        onOpen={(id) => {
          setPendingCloudId(id);
          setShowCloud(false);
          setEngine('bench');
        }}
      />

      {showDrive && (
        <DriveBrowser
          onClose={() => setShowDrive(false)}
          onImport={(files, folderHint) => {
            const tags: PendingImport['tags'] = {};
            for (const file of files) {
              tags[file.name] = classifyPart(file.name, folderHint);
            }
            setPending({ files, tags });
            setShowDrive(false);
            setEngine('bench');
          }}
        />
      )}
    </div>
  );
}
