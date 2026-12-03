# Subagent model badge

Shows which provider, model, and reasoning effort a DSH conversation is actually using — the main Agent and every subagent conversation — and lists the direct subagents' models from the parent conversation.

## What you see

- A centered pill above the message composer: `Model provider/model │ effort <id>`.
- In a parent conversation, a `N subagents` chip beside the pill. It opens a dropdown with every direct subagent's creation title, agent name, and route; selecting one opens that subagent's conversation.
- Hovering the pill shows whether the route came from the latest request header or from the child's creation descriptor.

## How it works

The Host half registers a client-visible Session projection, `subagentModel`. It folds each Session's committed events:

1. `request/header` — the effective provider, model, and reasoning effort of the latest request (authoritative, including routes a subagent inherited from its parent).
2. `subagent/descriptor` — the route declared when a subagent child was created, used only until its first request header arrives.

The Client half registers one `conversation.input.dock` entry. It reads the current Session's route through the standard projection seat, reads the parent catalog from `subagentCatalog`, and reads each child's route from Session summary values (refreshing the child's projections when a value is missing). Selecting a row navigates with the child's subagent address.

## Install

In DSH, open **Plugins** → **Install plugin** and enter the GitHub repository:

```
https://github.com/jove-rina/rinova-dsh-subagent-model-badge
```

Restart DSH after installing.

## Requirements

- DSH `>=0.2.2-rc.5 <0.3.0`.
- A Web/Desktop profile (the badge is a Web Client surface).

## Limitations

- Only direct subagents are listed; external executions are skipped.
- A child Session whose projection was never cached (for example, one that finished before this plugin was installed) shows `—` until it becomes live again.
- The badge displays routes only; it never changes model selection.
- The dropdown navigates to a child conversation; it does not control or interrupt the child.
