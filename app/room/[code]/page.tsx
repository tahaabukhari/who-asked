import type { Metadata } from 'next'
import { Room } from '@/components/room'

type Props = PageProps<'/room/[code]'>

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params
  return { title: `Room ${code.toUpperCase()}`, robots: { index: false } }
}

// ?screen=1 is the view for a projector: it follows the game without a seat.
export default async function Page({ params, searchParams }: Props) {
  const { code } = await params
  const { screen } = await searchParams
  return <Room code={code.toUpperCase()} bigScreen={screen !== undefined} />
}
