import { NextRequest, NextResponse } from "next/server";
import { SignJWT } from "jose";
import { connectDB } from "@/lib/mongodb";
import {User} from "@/models/User";


const secret = new TextEncoder().encode(process.env.JWT_SECRET);

export async function POST(req: NextRequest) {
    const { username, password }: { username?: string; password?: string } =
        await req.json();

    if (!username || !password) {
        return NextResponse.json(
            { error: "Username and password required" },
            { status: 400 }
        );
    }

    await connectDB();
    const user = await User.findOne({ name: username, password });

    if (!user) {
        return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const token = await new SignJWT({
        id: user._id.toString(),
        username: user.username,
    })
        .setProtectedHeader({ alg: "HS256" })
        .setExpirationTime("7d")
        .sign(secret);

    const res = NextResponse.json({ success: true });
    res.cookies.set("token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
    });
    return res;
}