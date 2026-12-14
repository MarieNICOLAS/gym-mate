import { onAuthStateChanged, type User } from "firebase/auth";
import {
    createContext,
    useContext,
    useEffect,
    useRef,
    useState,
    type PropsWithChildren,
} from "react";
import { createDatabaseService } from "../services/database";
import { auth, db } from "../services/firebase";
import type { Profile, WithId } from "../types/database";

type ProfileState = {
  uid: string;
  profile: WithId<Profile> | null;
  loading: boolean;
  error: boolean;
};
const AuthContext = createContext<{
  user: User | null;
  loading: boolean;
  profile: WithId<Profile> | null;
  profileLoading: boolean;
  profileError: boolean;
  reloadProfile: () => Promise<void>;
}>({
  user: null,
  loading: true,
  profile: null,
  profileLoading: false,
  profileError: false,
  reloadProfile: async () => {},
});

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileState, setProfileState] = useState<ProfileState | null>(null);
  const currentUid = useRef<string | null>(null);
  const generation = useRef(0);

  async function loadProfile(uid: string) {
    const request = ++generation.current;
    setProfileState({ uid, profile: null, loading: true, error: false });
    try {
      const profile = await createDatabaseService(
        db,
        uid,
      ).getOwnProfileFromServer();
      if (currentUid.current === uid && generation.current === request) {
        setProfileState({ uid, profile, loading: false, error: false });
        if (profile?.gymId) {
          void createDatabaseService(db, uid)
            .publishMemberProfile()
            .catch(() => {});
        }
      }
    } catch {
      if (currentUid.current === uid && generation.current === request) {
        setProfileState({ uid, profile: null, loading: false, error: true });
      }
    }
  }

  useEffect(() => {
    const stop = onAuthStateChanged(auth, (currentUser) => {
      currentUid.current = currentUser?.uid ?? null;
      generation.current += 1;
      setProfileState(null);
      setUser(currentUser);
      setLoading(false);
      if (currentUser) void loadProfile(currentUser.uid);
    });
    return () => {
      currentUid.current = null;
      generation.current += 1;
      stop();
    };
  }, []);

  const state = profileState?.uid === user?.uid ? profileState : null;
  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        profile: state?.profile ?? null,
        profileLoading: !!user && (!state || state.loading),
        profileError: state?.error ?? false,
        reloadProfile: async () => {
          if (currentUid.current) await loadProfile(currentUid.current);
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
