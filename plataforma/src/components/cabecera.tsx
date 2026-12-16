// Título de página con acciones a la derecha.
export function Cabecera({ titulo, subtitulo, children }: { titulo: string; subtitulo?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-light uppercase tracking-[0.06em]">{titulo}</h1>
        {subtitulo && <p className="mt-1 text-sm text-muted-foreground">{subtitulo}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Tarjeta({ titulo, descripcion, children, acciones }: { titulo?: string; descripcion?: React.ReactNode; children: React.ReactNode; acciones?: React.ReactNode }) {
  return (
    <section className="rounded-xl bg-card p-4 shadow-tarjeta sm:p-5">
      {(titulo || acciones) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            {titulo && <h2 className="text-[13px] font-semibold uppercase tracking-[0.1em]">{titulo}</h2>}
            {descripcion && <p className="mt-0.5 text-sm text-muted-foreground">{descripcion}</p>}
          </div>
          {acciones}
        </div>
      )}
      {children}
    </section>
  );
}
