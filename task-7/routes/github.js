// External API #2: GitHub REST API.
// Anonymous calls get 60 requests/hour per IP. When the visitor has signed in
// with GitHub (OAuth), we call on their behalf with their access token and
// get 5,000/hour. We pass GitHub's own quota back so the page can show it.

const express = require('express');
const { fetchJson } = require('../lib/http');
const { AppError, asyncHandler } = require('../lib/errors');

const router = express.Router();

const githubHeaders = (req) => ({
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  ...(req.session.accessToken ? { Authorization: `Bearer ${req.session.accessToken}` } : {}),
});

const quota = (headers) => ({
  limit: Number(headers.get('x-ratelimit-limit')),
  remaining: Number(headers.get('x-ratelimit-remaining')),
  resetsAt: new Date(Number(headers.get('x-ratelimit-reset')) * 1000).toISOString(),
  authenticated: undefined,
});

router.get('/users/:username', asyncHandler(async (req, res) => {
  const { username } = req.params;
  // GitHub usernames: 1–39 chars, letters, digits, single hyphens.
  if (!/^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(username)) throw new AppError(400, 'That is not a valid GitHub username.');

  const opts = { headers: githubHeaders(req), service: 'GitHub' };
  try {
    const [user, repos] = await Promise.all([
      fetchJson(`https://api.github.com/users/${username}`, opts),
      fetchJson(`https://api.github.com/users/${username}/repos?sort=updated&per_page=6`, opts),
    ]);

    res.json({
      profile: {
        login: user.body.login, name: user.body.name, avatar: user.body.avatar_url, bio: user.body.bio,
        url: user.body.html_url, publicRepos: user.body.public_repos, followers: user.body.followers, following: user.body.following,
        location: user.body.location, createdAt: user.body.created_at,
      },
      repos: repos.body.map((r) => ({ name: r.name, url: r.html_url, description: r.description, stars: r.stargazers_count, language: r.language, updatedAt: r.updated_at })),
      githubQuota: { ...quota(repos.headers), authenticated: Boolean(req.session.accessToken) },
    });
  } catch (err) {
    if (err.upstreamStatus === 404) throw new AppError(404, `GitHub user "${username}" does not exist.`);
    // GitHub signals an exhausted quota with 403 + x-ratelimit-remaining: 0.
    if (err.upstreamStatus === 403 && err.upstreamHeaders?.get('x-ratelimit-remaining') === '0') {
      throw new AppError(429, 'GitHub rate limit reached for this IP. Sign in with GitHub for a higher limit.', {
        details: quota(err.upstreamHeaders),
      });
    }
    throw err;
  }
}));

module.exports = router;
