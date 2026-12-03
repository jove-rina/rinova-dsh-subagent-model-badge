window.__ModuleLoader__.load({
  id: '@rinova/dsh-subagent-model-badge',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useRef, useState, useSyncExternalStore } = React
    let createPortal = null
    try {
      const ReactDOM = require('react-dom')
      createPortal = typeof ReactDOM.createPortal === 'function' ? ReactDOM.createPortal : null
    } catch {
      createPortal = null
    }

    /** Locale namespace owned by this plugin. */
    const NS = 'subagentModel'

    const zh = {
      label: '模型',
      effort: '强度',
      title: '子智能体模型',
      count: '{count} 子智能体',
      tooltip: '模型：{route}\n强度：{effort}\n来源：{source}',
      sourceRequest: '最近一次请求',
      sourceDescriptor: '创建时声明',
    }

    const en = {
      label: 'Model',
      effort: 'effort',
      title: 'Subagent models',
      count: '{count} subagents',
      tooltip: 'Model: {route}\nEffort: {effort}\nSource: {source}',
      sourceRequest: 'latest request',
      sourceDescriptor: 'declared at creation',
    }

    /** Provider/model route text of one projected value. */
    function routeOf(value) {
      if (value.provider !== null && value.model !== null) return `${value.provider}/${value.model}`
      return value.provider ?? value.model ?? ''
    }

    /** One route's short label, including its effort when known. */
    function shortRoute(value) {
      const route = routeOf(value)
      return typeof value.effort === 'string' && value.effort !== '' ? `${route} · ${value.effort}` : route
    }

    /** Read one observable snapshot without assuming its exact shape. */
    function snapshotOf(source) {
      if (source === undefined || source === null) return undefined
      if (typeof source.getSnapshot === 'function') return source.getSnapshot()
      if (source.value !== undefined) return source.value
      return undefined
    }

    /** Subscribe to an observable snapshot; tolerate a missing subscription face. */
    function subscribeTo(source, listener) {
      if (source !== undefined && source !== null && typeof source.subscribe === 'function') {
        return source.subscribe(listener)
      }
      return () => {}
    }

    /**
     * Follow the Session list snapshot that carries per-Session summary
     * projections, without depending on which standard hooks a slot receives.
     * @param source - the inject-passed Session list observable.
     * @returns the current list value, absent while unavailable.
     */
    function useSessionList(source) {
      const subscribe = useCallback(cb => subscribeTo(source, cb), [source])
      const read = useCallback(() => snapshotOf(source), [source])
      return useSyncExternalStore(subscribe, read, read)
    }

    /**
     * The route one child Session projects, read from the session list's
     * summary values or from its explicitly loaded projections.
     * @param list - current Session list snapshot.
     * @param id - child Session id.
     * @returns the projected route, or undefined while unknown.
     */
    function childRoute(list, id) {
      if (list === undefined || list === null) return undefined
      const row = list.byId === undefined ? undefined : list.byId[id]
      const summary = row === undefined || row.projectionValues === undefined
        ? undefined
        : row.projectionValues.subagentModel
      if (summary !== undefined) return summary
      const snapshot = list.projectionsBySession === undefined ? undefined : list.projectionsBySession[id]
      const values = snapshot === undefined ? undefined : snapshot.values
      return values === undefined ? undefined : values.subagentModel
    }

    /** Shared pill geometry. */
    const pillStyle = {
      display: 'inline-flex',
      alignItems: 'baseline',
      gap: '8px',
      maxWidth: '100%',
      padding: '1px 10px',
      border: '1px solid currentColor',
      borderRadius: '999px',
      fontSize: '11px',
      lineHeight: '16px',
      opacity: 0.62,
      whiteSpace: 'nowrap',
    }

    /** Shared dropdown row geometry. */
    const rowStyle = {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: '12px',
      padding: '4px 8px',
      borderRadius: '6px',
      minWidth: 0,
    }

    /**
     * Dock entry above the composer. Shows the route this Session is using and,
     * in a parent conversation, a count chip that opens the direct children's
     * titles and routes; choosing one opens that child's conversation.
     * @param props - projection seat, Session list source, refresh verb, opener, and copy.
     */
    function ModelDock({ useProjection, sessionId, listSource, refresh, openSession, t }) {
      const tr = typeof t === 'function' ? t : key => key
      const value = typeof useProjection === 'function' ? useProjection('subagentModel') : undefined
      const projectedCatalog = typeof useProjection === 'function' ? useProjection('subagentCatalog') : undefined
      const list = useSessionList(listSource)
      const listedCatalog = list === undefined || list === null
        || list.projectionsBySession === undefined
        || list.projectionsBySession[sessionId] === undefined
        ? undefined
        : list.projectionsBySession[sessionId].values.subagentCatalog
      const entries = Array.isArray(projectedCatalog)
        ? projectedCatalog
        : Array.isArray(listedCatalog) ? listedCatalog : []
      const requested = useRef(new Set())
      const [, bump] = useState(0)
      const [open, setOpen] = useState(false)
      const [anchor, setAnchor] = useState(null)
      const chipRef = useRef(null)
      const menuRef = useRef(null)

      useEffect(() => {
        for (const entry of entries) {
          if (entry.mode === 'external') continue
          if (childRoute(list, entry.id) !== undefined) continue
          if (requested.current.has(entry.id)) continue
          requested.current.add(entry.id)
          Promise.resolve(refresh(entry.id)).then(
            () => bump(version => version + 1),
            () => {},
          )
        }
      }, [projectedCatalog, listedCatalog, list])

      useEffect(() => {
        if (!open) return undefined
        const onKey = event => { if (event.key === 'Escape') setOpen(false) }
        const onPointerDown = event => {
          const chip = chipRef.current
          const menu = menuRef.current
          if (chip !== null && chip.contains(event.target)) return
          if (menu !== null && menu.contains(event.target)) return
          setOpen(false)
        }
        window.addEventListener('keydown', onKey)
        document.addEventListener('pointerdown', onPointerDown, true)
        return () => {
          window.removeEventListener('keydown', onKey)
          document.removeEventListener('pointerdown', onPointerDown, true)
        }
      }, [open])

      const children = []
      for (const entry of entries) {
        if (entry.mode === 'external') continue
        const model = childRoute(list, entry.id)
        const name = entry.name ?? entry.id
        children.push({
          id: entry.id,
          title: entry.label ?? name,
          name,
          text: model === undefined || model === null ? '—' : shortRoute(model),
        })
      }

      const route = value === undefined || value === null ? '' : routeOf(value)
      if (route === '' && children.length === 0) return null
      const effort = value !== undefined && value !== null
        && typeof value.effort === 'string' && value.effort !== ''
        ? value.effort
        : null
      const source = value !== undefined && value !== null && value.source === 'descriptor'
        ? tr('sourceDescriptor')
        : tr('sourceRequest')

      const toggle = () => {
        if (open) {
          setOpen(false)
          return
        }
        const chip = chipRef.current
        if (chip !== null) {
          const rect = chip.getBoundingClientRect()
          setAnchor({
            left: Math.max(8, Math.min(rect.left, window.innerWidth - 388)),
            bottom: Math.max(8, window.innerHeight - rect.top + 8),
          })
        }
        setOpen(true)
      }

      const menu = open && children.length > 0
        ? h('div', {
          ref: menuRef,
          role: 'dialog',
          'aria-label': tr('title'),
          style: {
            position: 'fixed',
            left: anchor === null ? 8 : anchor.left,
            bottom: anchor === null ? 80 : anchor.bottom,
            zIndex: 60,
            minWidth: '240px',
            maxWidth: '380px',
            maxHeight: '280px',
            overflowY: 'auto',
            padding: '6px',
            border: '1px solid rgba(128,128,128,0.35)',
            borderRadius: '10px',
            background: 'var(--dsw-alias-bg-elevated, #1e1e20)',
            color: 'inherit',
            boxShadow: '0 10px 28px rgba(0,0,0,0.35)',
            display: 'flex',
            flexDirection: 'column',
            gap: '2px',
            fontSize: '12px',
            lineHeight: '18px',
          },
        }, [
          h('style', {
            key: '__style',
          }, '.dsh-subagent-model-row:hover{background:rgba(128,128,128,0.16)}'
            + '.dsh-subagent-model-row:focus-visible{outline:2px solid currentColor;outline-offset:-2px}'),
          h('div', { key: '__title', style: { padding: '2px 8px 4px', opacity: 0.55, fontSize: '11px' } }, tr('title')),
          ...children.map(child => h('div', {
            key: child.id,
            role: 'button',
            tabIndex: 0,
            className: 'dsh-subagent-model-row',
            'aria-label': `${child.title} ${child.name} ${child.text}`,
            onClick: () => {
              openSession(child.id)
              setOpen(false)
            },
            onKeyDown: event => {
              if (event.key !== 'Enter' && event.key !== ' ') return
              event.preventDefault()
              openSession(child.id)
              setOpen(false)
            },
            style: { ...rowStyle, cursor: 'pointer' },
          }, [
            h('div', {
              key: 'label',
              style: { display: 'flex', flexDirection: 'column', gap: '1px', minWidth: 0 },
            }, [
              h('span', {
                key: 'title',
                style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
              }, child.title),
              child.name === child.title ? null : h('span', {
                key: 'name',
                style: {
                  fontSize: '10px',
                  opacity: 0.6,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                },
              }, child.name),
            ]),
            h('span', {
              key: 'route',
              style: { flex: '0 0 auto', opacity: 0.7, fontVariantNumeric: 'tabular-nums' },
            }, child.text),
          ])),
        ])
        : null

      const body = createPortal !== null && menu !== null ? createPortal(menu, document.body) : menu

      return h('div', {
        style: {
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'baseline',
          gap: '8px',
          flexWrap: 'wrap',
          padding: '0 2px 6px',
          minWidth: 0,
          position: 'relative',
        },
      }, [
        route === '' ? null : h('span', {
          key: '__self',
          title: tr('tooltip', { route, effort: effort ?? '—', source }),
          style: pillStyle,
        },
        h('span', { style: { opacity: 0.75 } }, tr('label')),
        h('span', {
          style: {
            minWidth: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            fontVariantNumeric: 'tabular-nums',
          },
        }, route),
        effort === null ? null : h('span', {
          style: {
            display: 'inline-flex',
            alignItems: 'baseline',
            gap: '4px',
            paddingLeft: '8px',
            borderLeft: '1px solid currentColor',
          },
        },
        h('span', { style: { opacity: 0.75 } }, tr('effort')),
        h('span', null, effort))),
        children.length === 0 ? null : h('button', {
          key: '__children',
          ref: chipRef,
          type: 'button',
          'aria-haspopup': 'dialog',
          'aria-expanded': open,
          onClick: toggle,
          style: {
            display: 'inline-flex',
            alignItems: 'baseline',
            gap: '6px',
            padding: '1px 10px',
            border: '1px solid currentColor',
            borderRadius: '999px',
            background: 'transparent',
            color: 'inherit',
            font: 'inherit',
            fontSize: '11px',
            lineHeight: '16px',
            opacity: open ? 0.9 : 0.62,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          },
        }, [
          h('span', { key: 'text' }, tr('count', { count: children.length })),
          h('span', { key: 'chevron', 'aria-hidden': true }, open ? '▴' : '▾'),
        ]),
        body,
      ])
    }

    return {
      inject: ['slots', 'locale', 'sessions', 'uiWorkspace'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'subagent-model-badge: dictionaries')
        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name: 'conversation.input.dock',
          id: 'subagent-model',
          order: 20,
          locale: NS,
          inject: () => ({
            listSource: ctx.sessions.list,
            refresh: sessionId => ctx.sessions.refreshProjections(sessionId),
            openSession: sessionId => {
              const address = ctx.sessions.subagentAddress(sessionId)
              ctx.uiWorkspace.openSession(address ?? sessionId)
            },
          }),
        }, ModelDock))
      },
    }
  },
})
