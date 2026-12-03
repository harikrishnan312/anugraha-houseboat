"use client";
import { useRouter } from "next/navigation";

export default function LogoutButton() {
    const router = useRouter();

    async function logout(): Promise<void> {
        await fetch("/api/logout", { method: "POST" });
        router.push("/login");
        router.refresh();
    }

    return (
        <button
            onClick={logout}
            className="rounded-full bg-white/20 px-4 py-1.5 text-xs font-semibold text-white backdrop-blur transition hover:bg-white/30"
        >
            Logout
        </button>
    );
}