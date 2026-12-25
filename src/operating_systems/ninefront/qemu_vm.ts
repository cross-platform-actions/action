import * as fs from 'fs'
import * as path from 'path'

import {Vm as QemuVm, forwardFromLoopback} from '../../qemu_vm'
import {Drawterm} from '../../transports/drawterm'
import {DrawtermTransport} from '../../transports/drawterm_transport'
import {ForwardedEnvironment} from '../../transports/forwarded_environment'
import {RcSession} from '../../transports/rc_session'
import {SharedWorkspace} from '../../transports/shared_workspace'
import {RemoteShell} from '../../transports/transport'
import {Executor} from '../../utility'
import {
  NoopVmFileSystemSynchronizer,
  VmFileSystemSynchronizer
} from '../../vm_file_system_synchronizer'

export class Vm extends QemuVm {
  private static readonly rcpuHostPort = 17019
  private static readonly authHostPort = 10567

  private static readonly authDatabasePassword = 'runner123'

  override async init(): Promise<void> {
    await super.init()
    if (fs.existsSync(this.drawtermPath)) return

    throw Error(
      `drawterm, which 9front needs, is missing from the resources: ${this.drawtermPath}`
    )
  }

  override async setupWorkDirectory(): Promise<void> {}

  // drawterm has no connect timeout, so the bound also covers authenticating
  // and starting the session.
  protected override get readinessProbeTimeout(): number {
    return 5
  }

  protected get hardDriverFlags(): string[] {
    return [
      '-device',
      'virtio-blk,drive=drive0,bootindex=0,addr=0x02',
      '-drive',
      `if=none,file=${this.configuration.diskImage},id=drive0,cache=unsafe,discard=ignore,format=raw`
    ]
  }

  protected override get hostForwards(): string[] {
    return [
      forwardFromLoopback(Vm.rcpuHostPort, 17019),
      forwardFromLoopback(Vm.authHostPort, 567)
    ]
  }

  protected override createRemoteShell(executor: Executor): RemoteShell {
    return new DrawtermTransport({
      drawterm: this.drawterm,
      session: new RcSession({
        workspace: new SharedWorkspace(this.hostHomeDirectory),
        environment: new ForwardedEnvironment(this.environmentVariableNames)
      }),
      executor
    })
  }

  protected override createVmFileSystemSynchronizer(): VmFileSystemSynchronizer {
    return new NoopVmFileSystemSynchronizer()
  }

  private get drawterm(): Drawterm {
    return new Drawterm({
      path: this.drawtermPath,
      rcpuPort: Vm.rcpuHostPort,
      authPort: Vm.authHostPort,
      user: this.user,
      password: Vm.authDatabasePassword
    })
  }

  private get drawtermPath(): string {
    return path.join(this.resourcesDirectory.toString(), 'drawterm')
  }

  private get environmentVariableNames(): string[] {
    return this.input.environmentVariables.split(' ').filter(n => n !== '')
  }
}
