import { createLink, type LinkComponent } from '@tanstack/react-router'
import Button, { type ButtonProps } from '@mui/material/Button'

function AnchorButton(props: ButtonProps<'a'>) {
  return <Button component="a" {...props} />
}

const CreatedButtonLink = createLink(AnchorButton)

/** An MUI button that navigates: router-typed `to` / `params` / `search`, preloading on intent. */
export const ButtonLink: LinkComponent<typeof AnchorButton> = props => <CreatedButtonLink preload="intent" {...props} />
