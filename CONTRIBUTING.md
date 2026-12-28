# Contributing to Intentora

Thanks for helping. Intentora is small on purpose, so every change should make the sketch-to-prompt flow clearer or more faithful to the designer's intent.

## Ways to help

- Report a bug or a confusing interaction with steps to reproduce.
- Improve a prompt profile with evidence: a sketch, the prompt it produced, and what the target tool built.
- Add an AI provider preset (one entry in `src/ai/providers.ts`) and verify it from the AI dialog with *Test connection*.
- Add or improve a translation (see "Adding a language" in [INSTRUCTIONS.md](INSTRUCTIONS.md)).
- Pick an issue labelled `good first issue`.

## Development setup

```bash
npm ci
npm run dev
```

Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` before you push. If you change canvas or inspector behavior, also run `npm run test:e2e`.

## Pull requests

- One focused change per pull request.
- Follow the conventions in [INSTRUCTIONS.md](INSTRUCTIONS.md).
- Use Conventional Commits for commit messages.
- Include a screenshot for visual changes, in both English and Arabic when layout is affected.
- Add or update tests for model, store and prompt changes.

## License of contributions

By contributing you agree that your work is licensed under the project's license, [AGPL-3.0](LICENSE), with the additional terms in [NOTICE.md](NOTICE.md).

## Code of conduct

Be respectful and constructive. Harassment or discrimination of any kind is not tolerated.
