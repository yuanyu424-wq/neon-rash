import './style.css'
import { Game } from './game/Game'

const container = document.getElementById('app')!

// Boot once the DOM is ready.
new Game(container)
