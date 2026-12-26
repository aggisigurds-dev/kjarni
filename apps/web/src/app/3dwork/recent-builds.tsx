'use client';

/**
 * The builds worked on lately, newest first, as cards with pictures of their
 * parts — so the start page shows recent work to pick up again, not an empty
 * folder browser.
 *
 * What this computer has shows at once; Supabase fills in builds made
 * elsewhere a moment later. Pictures come from this computer's copies, drawn
 * the first time a build is opened here; one never opened here shows its part
 * names instead.
 *
 * Each card can be renamed, and saved as a copy under a new name — the
 * "Vista sem…" that leaves the build as it is, to go back to.
 */

import { useCallback, useEffect, useState } from 'react';
import { Boxes, Copy, Ellipsis, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { bumpVersionName, copyBuild, failureNote } from '@/lib/3dwork/parts-library';
import type { Part, Project } from '@/lib/3dwork/project';
import {
  buildLabel,
  cleanPartName,
  cloudIsNewer,
  mergeProjectLists,
  type ProjectListEntry,
} from '@/lib/3dwork/project-sync';
import { listProjects, loadGeometry, saveGeometry, saveProject } from '@/lib/3dwork/storage';
import {
  listCloudProjects,
  loadCloudGeometry,
  loadFromCloud,
  renameCloudBuild,
  saveToCloud,
} from '@/lib/3dwork/supabase-sync';
import { NameDialog } from './name-dialog';

/** A build with every mesh it refers to: this computer's copy, or Supabase's when that is newer or the only one. */
async function loadBuild(entry: ProjectListEntry): Promise<{ project: Project; geometries: Map<string, Float32Array> }> {
  const here = (await listProjects()).find((project) => project.id === entry.id);
  if (!here || (entry.cloud && cloudIsNewer(here.updatedAt, entry.updatedAt))) return loadFromCloud(entry.id);
  const geometries = new Map<string, Float32Array>();
  const pending: Part[] = [...here.parts];
  for (let index = 0; index < pending.length; index++) {
    const part = pending[index];
    for (const version of part.versions ?? []) {
      const soup = (await loadGeometry(version.id)) ?? (entry.cloud ? await loadCloudGeometry(entry.id, version.id) : null);
      if (soup) geometries.set(version.id, soup);
    }
    if (part.group) pending.push(...part.group.members);
  }
  return { project: here, geometries };
}

/** Cards on the start page before the rest wait for the Projects list. */
const SHOWN = 8;

function BuildCard({
  entry,
  onOpen,
  onRename,
  onSaveAs,
  compact = false,
}: {
  entry: ProjectListEntry;
  onOpen: () => void;
  onRename: () => void;
  onSaveAs: () => void;
  compact?: boolean;
}) {
  const names = (entry.partNames ?? []).map(cleanPartName);
  const picture = entry.thumbnails?.[0];
  const title = buildLabel(entry.name, entry.partNames);
  const date = Number.isFinite(entry.updatedAt) ? new Intl.DateTimeFormat('is-IS', { dateStyle: 'short' }).format(entry.updatedAt) : '';
  return (
    <div className="dw-project-card relative flex min-w-0 flex-col rounded-2xl border border-[var(--wb-panel-border)] bg-[var(--wb-panel)] transition-colors hover:border-[#bfa16d]">
      <button
        type="button"
        onClick={onOpen}
        title={names.join('\n')}
        className="flex min-w-0 flex-1 flex-col text-left"
      >
        <span className={'dw-project-image rounded-t-2xl ' + (compact ? 'dw-project-image-compact ' : '') + (picture ? '' : 'dw-project-image-empty')}>
          {picture ? (
            // Existing project thumbnails are local data URLs.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={picture} alt="" loading="lazy" />
          ) : (
            <span className="dw-project-placeholder"><span className="dw-project-placeholder-icon"><Boxes className="size-6" aria-hidden /></span><span>Engin forskoðun</span></span>
          )}
        </span>
        <span className="dw-project-caption flex flex-1 flex-col gap-1.5 py-3 pl-3 pr-12">
          <span className="line-clamp-2 text-sm leading-snug font-semibold text-[var(--wb-ink)] [overflow-wrap:anywhere]">
            {title}
          </span>
          <span className="flex flex-wrap items-baseline justify-between gap-x-2 text-xs text-[var(--wb-ink-mute)]">
            <span>{entry.parts} {entry.parts === 1 ? 'partur' : 'partar'}</span>
            <span>{date}</span>
          </span>
          {!entry.cloud && (
            <span className="text-[0.65rem] font-semibold text-amber-600">Aðeins í þessu tæki</span>
          )}
        </span>
      </button>
      <details name="3dwork-project-actions" className="absolute right-1.5 bottom-2">
        <summary aria-label={`Aðgerðir fyrir ${title}`} className="flex size-10 cursor-pointer list-none items-center justify-center rounded-lg text-[var(--wb-ink-mute)] hover:bg-[var(--wb-tool-hover)] [&::-webkit-details-marker]:hidden">
          <Ellipsis className="size-5" aria-hidden />
        </summary>
        <div className="absolute right-0 bottom-full z-10 w-40 rounded-xl border border-[var(--wb-tool-border)] bg-[var(--wb-panel)] p-1 text-sm shadow-lg">
          <button type="button" onClick={(event) => {
            event.currentTarget.closest('details')?.removeAttribute('open');
            onRename();
          }} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left hover:bg-[var(--wb-tool-hover)]">
            <Pencil className="size-4" aria-hidden /> Endurnefna
          </button>
          <button type="button" onClick={(event) => {
            event.currentTarget.closest('details')?.removeAttribute('open');
            onSaveAs();
          }} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left hover:bg-[var(--wb-tool-hover)]">
            <Copy className="size-4" aria-hidden /> Vista afrit
          </button>
        </div>
      </details>
    </div>
  );
}

export function RecentBuilds({
  onOpen,
  onShowAll,
  compact = false,
}: {
  onOpen: (entry: ProjectListEntry) => void;
  onShowAll: () => void;
  /** Use smaller previews on compact lists. */
  compact?: boolean;
}) {
  const [entries, setEntries] = useState<ProjectListEntry[] | null>(null);
  const [cloudFailed, setCloudFailed] = useState(false);
  // Bumped after a rename or a copy, so the list is read again.
  const [generation, setGeneration] = useState(0);
  const [naming, setNaming] = useState<{ mode: 'rename' | 'saveas'; entry: ProjectListEntry } | null>(null);
  const [busy, setBusy] = useState(false);

  const rename = useCallback(async (entry: ProjectListEntry, name: string) => {
    setBusy(true);
    try {
      // A new name is not a new edit: both copies keep their stamps, so a
      // rename never makes an older copy win over newer work on the other side.
      // Supabase first, so a failed rename there leaves both names as they were.
      if (entry.cloud) await renameCloudBuild(entry.id, name);
      const here = (await listProjects()).find((project) => project.id === entry.id);
      if (here) await saveProject({ ...here, name }, here.updatedAt);
      setNaming(null);
      setGeneration((value) => value + 1);
      toast.success(`Endurnefnt í „${name}“.`);
    } catch (error) {
      toast.error(failureNote(error, 'Náði ekki að endurnefna.'));
    } finally {
      setBusy(false);
    }
  }, []);

  const saveAs = useCallback(async (entry: ProjectListEntry, name: string) => {
    setBusy(true);
    try {
      const build = await loadBuild(entry);
      const copy = copyBuild(build.project, name, build.geometries);
      for (const [id, soup] of copy.geometries) await saveGeometry(id, soup);
      await saveProject(copy.project, copy.project.updatedAt);
      try {
        const { updatedAt } = await saveToCloud(copy.project, copy.geometries, copy.project.updatedAt);
        await saveProject(copy.project, updatedAt);
      } catch {
        toast.message('Afritið er á þessari tölvu — það fer á Supabase þegar það er opnað.');
      }
      setNaming(null);
      setGeneration((value) => value + 1);
      toast.success(`Vistað sem „${copy.project.name}“.`);
    } catch (error) {
      toast.error(failureNote(error, 'Náði ekki að vista afritið.'));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const saved = await listProjects();
      const local = saved
        .filter((project) => project.parts.length > 0)
        .map((project) => ({
          id: project.id,
          name: project.name,
          parts: project.parts.length,
          updatedAt: project.updatedAt ?? 0,
          partNames: project.parts.map((part) => part.name),
          thumbnails: project.parts
            .map((part) => part.thumbnail)
            .filter((thumbnail): thumbnail is string => Boolean(thumbnail)),
        }));
      if (cancelled) return;
      // A build with no parts ("New build · 0 parts") is not work to pick up.
      setEntries(mergeProjectLists(local, []).filter((entry) => entry.parts > 0));
      try {
        const cloud = await listCloudProjects();
        if (!cancelled) setEntries(mergeProjectLists(local, cloud.filter((entry) => entry.parts > 0)).filter((entry) => entry.parts > 0));
      } catch {
        if (!cancelled) setCloudFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [generation]);

  return (
    <section aria-labelledby="dw-recent-title">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="dw-recent-title" className="text-xl leading-tight font-semibold tracking-tight text-[var(--wb-ink)] sm:text-2xl">Nýleg verkefni</h2>
        <button type="button" onClick={onShowAll} className="min-h-11 shrink-0 rounded-xl border border-[var(--wb-tool-border)] px-2.5 text-xs font-semibold text-[#e5bd75] hover:bg-[var(--wb-tool-hover)]">
          Öll verkefni
        </button>
      </div>
      {cloudFailed && <p className="mb-3 text-xs text-[var(--wb-ink-mute)]">Náði ekki í skýið. Sýni verkefni úr þessu tæki.</p>}
      {entries === null ? (
        <p role="status" className="text-sm text-[var(--wb-ink-mute)]">Sæki verkefnin þín…</p>
      ) : entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--wb-panel-border)] px-4 py-7 text-center">
          <Boxes className="mx-auto mb-2 size-7 text-[#c5a46e]" aria-hidden />
          <p className="text-sm text-[var(--wb-ink-mute)]">Engin nýleg verkefni.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {entries.slice(0, SHOWN).map((entry) => (
            <BuildCard
              key={entry.id}
              compact={compact}
              entry={entry}
              onOpen={() => onOpen(entry)}
              onRename={() => setNaming({ mode: 'rename', entry })}
              onSaveAs={() => setNaming({ mode: 'saveas', entry })}
            />
          ))}
        </div>
      )}
      <NameDialog
        open={naming !== null}
        title={naming?.mode === 'saveas' ? 'Vista verkefnið sem…' : 'Endurnefna verkefnið'}
        hint={
          naming?.mode === 'saveas'
            ? 'Afrit undir nýju nafni. Verkefnið sjálft stendur eins og það er — þangað geturðu farið aftur.'
            : undefined
        }
        defaultName={
          naming
            ? naming.mode === 'saveas'
              ? bumpVersionName(buildLabel(naming.entry.name, naming.entry.partNames))
              : naming.entry.name
            : ''
        }
        confirmLabel={naming?.mode === 'saveas' ? 'Vista sem' : 'Vista nafn'}
        busy={busy}
        onCancel={() => setNaming(null)}
        onConfirm={(name) =>
          naming ? (naming.mode === 'saveas' ? saveAs(naming.entry, name) : rename(naming.entry, name)) : undefined
        }
      />
    </section>
  );
}
