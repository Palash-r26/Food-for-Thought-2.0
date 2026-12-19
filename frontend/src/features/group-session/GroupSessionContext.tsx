import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import { useSelector } from "react-redux";
import { toast } from "react-toastify";
import { apiClient, ApiError } from "../../api/client";
import type { RootState } from "../../app/store";

export type GroupSessionState = {
  active: true;
  groupOrderId: string;
  restaurantId: string;
  memberId: string;
} | null;

export type GroupCartItemSnapshot = {
  id: string;
  addedById: string;
  menuItemId: string;
  qty: number;
  unitPricePaise: number;
  notes: string | null;
  menuItem: { id: string; name: string; veg: boolean; available: boolean } | null;
};

export type GroupCartSnapshot = {
  id: string;
  code: string;
  name: string;
  vendorId: string;
  vendorName: string;
  hostId: string;
  status: "OPEN" | "LOCKED" | "PAYING" | "PLACED" | "CANCELLED";
  expiresAt: string | null;
  members: { userId: string; name: string }[];
  items: GroupCartItemSnapshot[];
  totalPaise: number;
};

type AddDishInput = {
  menuItemId: string;
  name: string;
  pricePaise: number;
  veg: boolean;
  notes?: string;
};

type GroupSessionContextValue = {
  session: GroupSessionState;
  cart: GroupCartSnapshot | null;
  pendingKeys: Record<string, boolean>;
  startSession: (params: {
    groupOrderId: string;
    restaurantId: string;
    memberId: string;
  }) => boolean;
  exitSession: (opts?: { confirmCustomization?: boolean; silent?: boolean }) => void;
  refresh: () => Promise<void>;
  addDish: (dish: AddDishInput) => Promise<void>;
  updateQty: (itemId: string, nextQty: number) => Promise<void>;
};

const STORAGE_KEY = "activeGroupSession";

function readStoredSession(): GroupSessionState {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GroupSessionState;
    if (
      parsed &&
      parsed.active === true &&
      typeof parsed.groupOrderId === "string" &&
      typeof parsed.restaurantId === "string" &&
      typeof parsed.memberId === "string"
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredSession(session: GroupSessionState) {
  if (typeof window === "undefined") return;
  if (session) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } else {
    window.localStorage.removeItem(STORAGE_KEY);
  }
}

const defaultContextValue: GroupSessionContextValue = {
  session: null,
  cart: null,
  pendingKeys: {},
  startSession: () => false,
  exitSession: () => {},
  refresh: async () => {},
  addDish: async () => {},
  updateQty: async () => {},
};

const GroupSessionContext = createContext<GroupSessionContextValue>(defaultContextValue);

export function GroupSessionProvider({ children }: PropsWithChildren) {
  const user = useSelector((state: RootState) => state.auth.user);
  const [session, setSession] = useState<GroupSessionState>(() => readStoredSession());
  const [cart, setCart] = useState<GroupCartSnapshot | null>(null);
  const [pendingKeys, setPendingKeys] = useState<Record<string, boolean>>({});
  const clearingRef = useRef(false);

  const clearWithReason = useCallback((message?: string) => {
    if (clearingRef.current) return;
    clearingRef.current = true;
    writeStoredSession(null);
    setSession(null);
    setCart(null);
    if (message) toast.info(message);
    window.setTimeout(() => {
      clearingRef.current = false;
    }, 300);
  }, []);

  const refresh = useCallback(async () => {
    if (!session?.active || !user) return;
    try {
      const data = await apiClient<GroupCartSnapshot>(
        `/group-carts/${encodeURIComponent(session.groupOrderId)}`,
      );
      const isMember = data.members.some((m) => m.userId === user.id);
      if (!isMember) {
        clearWithReason("You were removed from the group order.");
        return;
      }
      const isExpired = Boolean(
        data.expiresAt && new Date(data.expiresAt).getTime() <= Date.now(),
      );
      if (isExpired) {
        clearWithReason("Group order session expired.");
        return;
      }
      if (data.status === "LOCKED" || data.status === "PAYING") {
        clearWithReason("Cart locked by host. Group browsing session ended.");
        return;
      }
      if (data.status === "PLACED") {
        clearWithReason("Group order has been placed.");
        return;
      }
      if (data.status === "CANCELLED") {
        clearWithReason("Group order was cancelled.");
        return;
      }
      setCart(data);
    } catch (error) {
      if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
        clearWithReason("Group session ended: cart unavailable or you were removed.");
      }
    }
  }, [clearWithReason, session?.active, session?.groupOrderId, user]);

  useEffect(() => {
    if (!session?.active || !user) {
      setCart(null);
      return;
    }
    void refresh();
    const timer = window.setInterval(() => void refresh(), 4000);
    return () => window.clearInterval(timer);
  }, [refresh, session?.active, user]);

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key !== STORAGE_KEY) return;
      setSession(readStoredSession());
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const startSession = useCallback(
    (params: { groupOrderId: string; restaurantId: string; memberId: string }) => {
      if (session?.active && session.groupOrderId !== params.groupOrderId) {
        const confirmed = window.confirm(
          "You already have an active group order session. Leave it and switch to this group?",
        );
        if (!confirmed) return false;
      }
      const next: GroupSessionState = {
        active: true,
        groupOrderId: params.groupOrderId,
        restaurantId: params.restaurantId,
        memberId: params.memberId,
      };
      writeStoredSession(next);
      setSession(next);
      return true;
    },
    [session],
  );

  const exitSession = useCallback(
    (opts?: { confirmCustomization?: boolean; silent?: boolean }) => {
      if (opts?.confirmCustomization) {
        const confirmed = window.confirm(
          "You are customizing a dish. Exit group session anyway?",
        );
        if (!confirmed) return;
      }
      writeStoredSession(null);
      setSession(null);
      setCart(null);
      if (!opts?.silent) {
        toast.info("Exited group order session. Your added items stay in the group cart.");
      }
    },
    [],
  );

  const addDish = useCallback(
    async (dish: AddDishInput) => {
      if (!session?.active) return;
      const key = `add:${dish.menuItemId}`;
      if (pendingKeys[key]) return;
      setPendingKeys((prev) => ({ ...prev, [key]: true }));

      const tempId = `optimistic-${Date.now()}-${Math.random()}`;
      const previousCart = cart;
      if (cart) {
        setCart({
          ...cart,
          totalPaise: cart.totalPaise + dish.pricePaise,
          items: [
            ...cart.items,
            {
              id: tempId,
              addedById: session.memberId,
              menuItemId: dish.menuItemId,
              qty: 1,
              unitPricePaise: dish.pricePaise,
              notes: dish.notes ?? null,
              menuItem: {
                id: dish.menuItemId,
                name: dish.name,
                veg: dish.veg,
                available: true,
              },
            },
          ],
        });
      }

      const idempotencyKey =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`;

      try {
        await apiClient(`/group-carts/${session.groupOrderId}/items`, {
          method: "POST",
          body: JSON.stringify({
            menuItemId: dish.menuItemId,
            qty: 1,
            notes: dish.notes,
            idempotencyKey,
          }),
        });
        toast.success("Added to group cart");
        await refresh();
      } catch (error) {
        setCart(previousCart);
        toast.error(error instanceof Error ? error.message : "Could not add dish to group cart.");
      } finally {
        setPendingKeys((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
      }
    },
    [cart, pendingKeys, refresh, session],
  );

  const updateQty = useCallback(
    async (itemId: string, nextQty: number) => {
      if (!session?.active) return;
      const key = `qty:${itemId}`;
      if (pendingKeys[key]) return;
      setPendingKeys((prev) => ({ ...prev, [key]: true }));

      const previousCart = cart;
      if (cart) {
        const target = cart.items.find((i) => i.id === itemId);
        if (target) {
          const deltaPaise = (nextQty - target.qty) * target.unitPricePaise;
          setCart({
            ...cart,
            totalPaise: Math.max(0, cart.totalPaise + deltaPaise),
            items:
              nextQty <= 0
                ? cart.items.filter((i) => i.id !== itemId)
                : cart.items.map((i) => (i.id === itemId ? { ...i, qty: nextQty } : i)),
          });
        }
      }

      try {
        if (nextQty <= 0) {
          await apiClient(`/group-carts/${session.groupOrderId}/items/${itemId}`, {
            method: "DELETE",
          });
        } else {
          await apiClient(`/group-carts/${session.groupOrderId}/items/${itemId}`, {
            method: "PATCH",
            body: JSON.stringify({ qty: nextQty }),
          });
        }
        await refresh();
      } catch (error) {
        setCart(previousCart);
        toast.error(error instanceof Error ? error.message : "Could not update quantity.");
      } finally {
        setPendingKeys((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
      }
    },
    [cart, pendingKeys, refresh, session],
  );

  const value = useMemo<GroupSessionContextValue>(
    () => ({
      session,
      cart,
      pendingKeys,
      startSession,
      exitSession,
      refresh,
      addDish,
      updateQty,
    }),
    [session, cart, pendingKeys, startSession, exitSession, refresh, addDish, updateQty],
  );

  return (
    <GroupSessionContext.Provider value={value}>
      {children}
    </GroupSessionContext.Provider>
  );
}

export function useGroupSession() {
  return useContext(GroupSessionContext);
}
