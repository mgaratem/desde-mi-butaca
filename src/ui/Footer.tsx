export function Footer({ className }: { className?: string }) {
  return (
    <footer className={className ? `footer ${className}` : 'footer'}>
      Creado por{' '}
      <a href="https://github.com/mgaratem" target="_blank" rel="noreferrer">
        mgaratem
      </a>{' '}
      · 2026
    </footer>
  )
}
