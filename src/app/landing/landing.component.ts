import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-landing',
  standalone: true,
  templateUrl: './landing.component.html',
  styleUrl: './landing.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LandingComponent {
  readonly title = 'Try it yourself - Change Detection';
  readonly subtitle = 'A sandbox for experimenting with change detection and Angular signals.';

  readonly features = [
    {
      name: 'Zone-driven detection',
      description: 'Zone.js triggers a check on every async task, even when nothing visible changed.'
    },
    {
      name: 'OnPush strategy',
      description: 'Components are only checked when an input changes, an event fires, or they are marked dirty.'
    },
    {
      name: 'Signals',
      description: 'Fine-grained reactivity that tells Angular exactly what to re-render.'
    }
  ];
}
