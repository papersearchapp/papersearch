import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/auth/mfa')({
  component: RouteComponent,
})

function RouteComponent() {
  return <div>Hello "/auth/mfa"!</div>
}
