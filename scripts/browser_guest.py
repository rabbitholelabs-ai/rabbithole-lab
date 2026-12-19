"""Provide a synthetic guest session to local browser journeys."""

import json
import time

TOKEN = "local-browser-guest-token"
USER = {"id": "00000000-0000-4000-8000-000000000001", "is_anonymous": True}


def mock_guest(context):
    """Answer the anonymous sign-up the site makes when a visitor first checks a request, starts a dig or creates a key."""
    signups = []

    def signup(route):
        if route.request.method != "POST":
            return route.fallback()
        signups.append("signup")
        return route.fulfill(json={
            "access_token": TOKEN, "token_type": "bearer",
            "refresh_token": "local-browser-refresh", "expires_in": 3600,
            "user": USER,
        })

    context.route("https://placeholder.supabase.co/auth/v1/signup", signup)
    return TOKEN, signups


def seed_guest(context):
    """Start the context with a guest session already saved in this browser, as a returning visitor has it.
    Reading screens (the run page, Your digs) never create an account, so this is how they get one to read with.
    The key is supabase-js's default for the CI placeholder project: sb-<project ref>-auth-token."""
    session = {
        "access_token": TOKEN, "token_type": "bearer", "refresh_token": "local-browser-refresh",
        "expires_in": 3600, "expires_at": int(time.time()) + 3600, "user": USER,
    }
    context.add_init_script(
        f"if (!localStorage.getItem('sb-placeholder-auth-token')) localStorage.setItem('sb-placeholder-auth-token', {json.dumps(json.dumps(session))});"
    )
    return TOKEN
