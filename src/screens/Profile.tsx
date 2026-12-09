import { memo, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { openExternal } from "../lib/native";
import { Avatar } from "../components/Avatar";
import { AvatarEditor } from "../components/AvatarEditor";
import { chipClass } from "../components/chip";
import { BOOK_GLYPH, MODE_GLYPHS, NavGlyph } from "../components/NavGlyph";
import { useAuth } from "../auth/AuthProvider";
import {
  APPEARANCE_MODES,
  MODE_LABEL,
  saveAppearance,
  useAppearanceChoice,
} from "../lib/appearance";
import { AVATAR_KEY, useSettingValue } from "../lib/profile";
import { getContactLine, getDisplayName } from "../lib/user";
import { Trends } from "./Trends";
import { PageHeader } from "../components/PageHeader";
import { Chevron, ProfileBack } from "./profile/chrome";

const TrendsPane = memo(Trends);

export function Profile() {
  return (
    <div>
      <PageHeader
        title="Profile"
        pill={
          <>
            <Link
              to="/library"
              className="header-pill-icon"
              aria-label="MIRIN"
            >
              <NavGlyph glyph={BOOK_GLYPH} active={false} className="nav-glyph-sm" />
            </Link>
            <Link
              to="/profile/account"
              className="header-pill-icon"
              aria-label="Account"
            >
              <GearIcon />
            </Link>
          </>
        }
      />
      <Link
        to="/profile/culture/etiquette"
        className="mb-6 flex min-h-16 items-center justify-between gap-4 rounded-xl border border-hairline bg-surface px-4 py-3 transition-colors hover:bg-wash"
      >
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold">Beyond the lift</span>
          <span className="mt-1 block text-[13px] text-muted">Gym etiquette, reflection, and training together</span>
        </span>
        <span aria-hidden="true" className="shrink-0 text-muted">›</span>
      </Link>
      <Link to="/home" className="mb-4 flex min-h-12 items-center justify-between rounded-xl border border-hairline bg-surface px-4 text-sm font-medium md:hidden">
        <span>Home · Explore MIRIN</span><span aria-hidden="true">›</span>
      </Link>
      <TrendsPane />
    </div>
  );
}

export function ProfileAccount() {
  const { user, signOut, deleteAccount } = useAuth();
  const { mode } = useAppearanceChoice();
  const avatar = useSettingValue(AVATAR_KEY);
  const [editorOpen, setEditorOpen] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [deleteArmed, setDeleteArmed] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [glyphsReady, setGlyphsReady] = useState(false);
  const displayName = getDisplayName(user);
  const contact = getContactLine(user);

  useEffect(() => {
    const id = requestAnimationFrame(() => setGlyphsReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <div>
      <PageHeader title="Account" back={<ProfileBack />} />

      <section className="identity-card glass rounded-xl">
        <div className="identity-row flex items-center gap-4 p-4">
          <button
            type="button"
            className="relative z-10 shrink-0 rounded-pill transition-transform duration-150 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
            aria-label="Edit photo"
            onClick={() => {
              if (avatar === null) return;
              setEditorOpen(true);
            }}
          >
            <Avatar
              src={avatar || null}
              name={displayName}
              email={contact}
              size={64}
            />
            <span className="pointer-events-none absolute -right-0.5 -bottom-0.5 flex h-6 w-6 items-center justify-center rounded-pill border border-glass-border bg-bg text-ink shadow-float">
              <CameraIcon />
            </span>
          </button>
          <Link
            to="/profile/details"
            className="identity-link relative z-10 -my-4 -mr-4 flex min-h-16 min-w-0 flex-1 items-center gap-3 py-4 pr-4"
          >
            <span className="sr-only">Details</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold tracking-tight">
                {displayName || "No name set"}
              </span>
              {contact ? (
                <span className="mt-0.5 block truncate text-[13px] text-muted">
                  {contact}
                </span>
              ) : null}
            </span>
            <span className="text-muted">
              <Chevron />
            </span>
          </Link>
        </div>

        <div className="border-t border-glass-border px-4 pt-4">
          <div
            role="group"
            aria-label="Appearance"
            className="appearance-track flex w-full overflow-hidden rounded-pill p-0.5"
          >
            {APPEARANCE_MODES.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={mode === option}
                aria-label={MODE_LABEL[option]}
                onClick={() => void saveAppearance(option)}
                className={`${chipClass(mode === option)} appearance-choice h-11 flex-1 px-3 text-sm`}
              >
                {option === "system" ? (
                  MODE_LABEL.system
                ) : (
                  <NavGlyph
                    glyph={MODE_GLYPHS[option]}
                    active={mode === option}
                    animate={glyphsReady}
                    className="nav-glyph-sm nav-glyph-tone"
                  />
                )}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          className={`account-signout mt-2 flex h-12 w-full items-center px-4 text-left text-sm font-medium text-ink ${signOutError ? "" : "rounded-b-xl"}`}
          onClick={() => {
            setSignOutError(null);
            void signOut().then((result) => {
              if (result.error) setSignOutError(result.error);
            });
          }}
        >
          <span>Sign out</span>
        </button>
        {signOutError ? (
          <p className="px-4 pt-1 pb-4 text-[13px] leading-relaxed text-ink" role="alert">
            {signOutError}
          </p>
        ) : null}
        <button
          type="button"
          className="mt-2 flex h-12 w-full items-center px-4 text-left text-sm font-medium text-ink"
          disabled={deleting}
          onClick={() => {
            setDeleteError(null);
            if (!deleteArmed) {
              setDeleteArmed(true);
              return;
            }
            setDeleting(true);
            void deleteAccount().then((result) => {
              setDeleting(false);
              setDeleteArmed(false);
              if (result.error) setDeleteError(result.error);
            });
          }}
        >
          <span>
            {deleting
              ? "Deleting…"
              : deleteArmed
                ? "Delete account and log"
                : "Delete account"}
          </span>
        </button>
        <p className="px-4 pb-4 text-[13px] leading-relaxed text-muted">
          {deleteError ? (
            <span role="alert" className="text-ink">
              {deleteError}
            </span>
          ) : deleteArmed ? (
            "This removes the login, workouts, body weight, macros, and profile. It cannot be undone."
          ) : (
            "Removes the login and everything synced to it."
          )}
        </p>
      </section>

      <section className="mt-12">
        <h2 className="text-[13px] font-medium text-muted">About</h2>
        <p className="mt-1.5 max-w-[65ch] text-[13px] leading-relaxed text-muted">
          Form videos and the clips in the library play through the embedded YouTube player and stay the
          property of their creators. By watching them here you agree to the{" "}
          <button
            type="button"
            className="text-ink transition-colors duration-150 hover:text-muted"
            onClick={() => void openExternal("https://www.youtube.com/t/terms")}
          >
            YouTube Terms of Service
          </button>
          .
        </p>
        <p className="mt-3 max-w-[65ch] text-[13px] leading-relaxed text-muted">
          The anatomy drawn in the overload panel is traced from the Body Atlas
          by{" "}
          <button
            type="button"
            className="text-ink transition-colors duration-150 hover:text-muted"
            onClick={() =>
              void openExternal(
                "https://www.figma.com/community/file/1320468164820924031",
              )
            }
          >
            Ryan Graves
          </button>
          , used under{" "}
          <button
            type="button"
            className="text-ink transition-colors duration-150 hover:text-muted"
            onClick={() =>
              void openExternal("https://creativecommons.org/licenses/by/4.0/")
            }
          >
            CC BY 4.0
          </button>
          . Fascicle counts and pennation angles come from published cadaveric
          measurements, not from the drawing.
        </p>
        <p className="mt-3 max-w-[65ch] text-[13px] leading-relaxed text-muted">
          The 3D muscle shells are from{" "}
          <button
            type="button"
            className="text-ink transition-colors duration-150 hover:text-muted"
            onClick={() =>
              void openExternal(
                "https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html",
              )
            }
          >
            BodyParts3D
          </button>
          {" "}
          (Database Center for Life Science,{" "}
          <button
            type="button"
            className="text-ink transition-colors duration-150 hover:text-muted"
            onClick={() =>
              void openExternal(
                "https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html",
              )
            }
          >
            current database license
          </button>
          ). Fiber paths are a Laplacian origin-to-insertion field on those
          meshes, following Choi and Blemker 2013 and the Alvar reconstruction.
        </p>
        <p className="mt-3">
          <Link
            to="/privacy"
            className="text-[13px] font-medium text-ink transition-colors duration-150 hover:text-muted"
          >
            Privacy
          </Link>
        </p>
      </section>

      <AvatarEditor
        open={editorOpen}
        storedSrc={avatar || ""}
        name={displayName}
        email={contact}
        onClose={() => setEditorOpen(false)}
      />
    </div>
  );
}

function GearIcon() {
  return (
    <svg viewBox="0 0 256 256" className="h-[1.375rem] w-[1.375rem]" aria-hidden="true">
      <path
        fill="currentColor"
        d="M128,80a48,48,0,1,0,48,48A48.05,48.05,0,0,0,128,80Zm0,80a32,32,0,1,1,32-32A32,32,0,0,1,128,160Zm88-29.84q.06-2.16,0-4.32l14.92-18.64a8,8,0,0,0,1.48-7.06,107.21,107.21,0,0,0-10.88-26.25,8,8,0,0,0-6-3.93l-23.72-2.64q-1.48-1.56-3-3L186,40.54a8,8,0,0,0-3.94-6,107.71,107.71,0,0,0-26.25-10.87,8,8,0,0,0-7.06,1.49L130.16,40Q128,40,125.84,40L107.2,25.11a8,8,0,0,0-7.06-1.48A107.6,107.6,0,0,0,73.89,34.51a8,8,0,0,0-3.93,6L67.32,64.27q-1.56,1.49-3,3L40.54,70a8,8,0,0,0-6,3.94,107.71,107.71,0,0,0-10.87,26.25,8,8,0,0,0,1.49,7.06L40,125.84Q40,128,40,130.16L25.11,148.8a8,8,0,0,0-1.48,7.06,107.21,107.21,0,0,0,10.88,26.25,8,8,0,0,0,6,3.93l23.72,2.64q1.49,1.56,3,3L70,215.46a8,8,0,0,0,3.94,6,107.71,107.71,0,0,0,26.25,10.87,8,8,0,0,0,7.06-1.49L125.84,216q2.16.06,4.32,0l18.64,14.92a8,8,0,0,0,7.06,1.48,107.21,107.21,0,0,0,26.25-10.88,8,8,0,0,0,3.93-6l2.64-23.72q1.56-1.48,3-3L215.46,186a8,8,0,0,0,6-3.94,107.71,107.71,0,0,0,10.87-26.25,8,8,0,0,0-1.49-7.06Zm-16.1-6.5a73.93,73.93,0,0,1,0,8.68,8,8,0,0,0,1.74,5.48l14.19,17.73a91.57,91.57,0,0,1-6.23,15L187,173.11a8,8,0,0,0-5.1,2.64,74.11,74.11,0,0,1-6.14,6.14,8,8,0,0,0-2.64,5.1l-2.51,22.58a91.32,91.32,0,0,1-15,6.23l-17.74-14.19a8,8,0,0,0-5-1.75h-.48a73.93,73.93,0,0,1-8.68,0,8,8,0,0,0-5.48,1.74L100.45,215.8a91.57,91.57,0,0,1-15-6.23L82.89,187a8,8,0,0,0-2.64-5.1,74.11,74.11,0,0,1-6.14-6.14,8,8,0,0,0-5.1-2.64L46.43,170.6a91.32,91.32,0,0,1-6.23-15l14.19-17.74a8,8,0,0,0,1.74-5.48,73.93,73.93,0,0,1,0-8.68,8,8,0,0,0-1.74-5.48L40.2,100.45a91.57,91.57,0,0,1,6.23-15L69,82.89a8,8,0,0,0,5.1-2.64,74.11,74.11,0,0,1,6.14-6.14A8,8,0,0,0,82.89,69L85.4,46.43a91.32,91.32,0,0,1,15-6.23l17.74,14.19a8,8,0,0,0,5.48,1.74,73.93,73.93,0,0,1,8.68,0,8,8,0,0,0,5.48-1.74L155.55,40.2a91.57,91.57,0,0,1,15,6.23L173.11,69a8,8,0,0,0,2.64,5.1,74.11,74.11,0,0,1,6.14,6.14,8,8,0,0,0,5.1,2.64l22.58,2.51a91.32,91.32,0,0,1,6.23,15l-14.19,17.74A8,8,0,0,0,199.87,123.66Z"
      />
    </svg>
  );
}

function CameraIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
      <path
        d="M2.25 5.75h2.1l.7-1.4h5.9l.7 1.4h2.1a1 1 0 0 1 1 1v5.5a1 1 0 0 1-1 1h-11.5a1 1 0 0 1-1-1v-5.5a1 1 0 0 1 1-1Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <circle
        cx="8"
        cy="9.1"
        r="1.7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
      />
    </svg>
  );
}
