# Changelog
All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).


## [Unreleased]
### Added
- Add support for MidnightBSD 4.1.1
- Add support for 9front. It has no SSH server, so the action runs commands
    over rcpu with drawterm and shares the runner's work directory with the
    guest instead of copying it
- Add `rc`, the Plan 9 shell, to the `shell` input

### Changed
- Download MidnightBSD images as a zstd compressed tar holding a raw disk image
    instead of as qcow2, which is a smaller download
    ([#151](https://github.com/cross-platform-actions/action/issues/151))
- Increase the MidnightBSD VM disk from 12 GB to 256 GB, more than a runner has
    free, so a job that fills the disk runs out of space on the runner, where
    the action detects it, before it does inside the VM
    ([#111](https://github.com/cross-platform-actions/action/issues/111))

## [1.9.0] - 2026-12-22
### Added
- Add support for FreeBSD 15.2 ([#176](https://github.com/cross-platform-actions/action/issues/176))
- Add support for OpenIndiana ([#20](https://github.com/cross-platform-actions/action/issues/20))
- Add support for NetBSD on i386 ([#35](https://github.com/cross-platform-actions/action/issues/35))
- Add GCC 14, the default system compiler, to the OpenIndiana image. It's also
    available as `cc`

### Changed
- Download FreeBSD images as a zstd compressed tar holding a raw disk image
    instead of as qcow2, which is a smaller download
    ([#151](https://github.com/cross-platform-actions/action/issues/151))
- Increase the VM disk of FreeBSD, NetBSD and OpenIndiana from 12 GB to 256 GB,
    more than a runner has free, so a job that fills the disk runs out of space
    on the runner, where the action detects it, before it does inside the VM
    ([#111](https://github.com/cross-platform-actions/action/issues/111),
    [#172](https://github.com/cross-platform-actions/action/issues/172)).
    NetBSD on VAX keeps its smaller disk
- Remove downloaded packages after a successful `pkg install` on OpenIndiana, to
    save disk space

### Fixed
- Scope `StrictHostKeyChecking=accept-new` inside the `Host` block written to
    `~/.ssh/config` and separate it from existing entries
    ([#175](https://github.com/cross-platform-actions/action/pull/175)).
    Previously it was written before `Host`, so any preceding `Host` block in
    `~/.ssh/config` captured it and left the VM host on the default `ask`
    policy, causing `Host key verification failed.` errors. When `~/.ssh/config`
    was empty, it also applied globally instead of only to the VM
- A job no longer hangs until it times out when the runner runs out of disk
    space for the VM's disk image. QEMU paused the VM, which left the command
    running inside it waiting forever. The VM is now stopped, its disk image is
    deleted to give the runner its disk space back, and the step fails with an
    error saying that the runner ran out of disk space, both in the action's
    own step and in later steps that use `cpa.sh`

## [1.8.0] - 2026-11-18
### Added
- Add support for OmniOS r151060
- Add support for NetBSD on SPARC64 ([#41](https://github.com/cross-platform-actions/action/issues/41))
- Add support for NetBSD 11.1

### Changed
- Bump the bundled QEMU to 11.1.3

## [1.7.0] - 2026-10-25
### Added
- Add support for OpenBSD 8.0 ([#171](https://github.com/cross-platform-actions/action/issues/171))
- Add support for NetBSD 10.2 ([#169](https://github.com/cross-platform-actions/action/issues/169))

## [1.6.0] - 2026-09-12
### Added
- Add support for FreeBSD 14.5 ([#168](https://github.com/cross-platform-actions/action/issues/168))
- Add support for NetBSD 9.5

### Fixed
- DragonFly BSD guests no longer occasionally start a job without working
    connectivity ([#164](https://github.com/cross-platform-actions/action/issues/164)).
    The image configured its interface with `dhclient`, which daemonizes before
    the DHCP exchange finishes, so the boot never waited for the network and the
    first step could run while the guest still had no route off its own subnet.
    The image now configures the interface statically, from the lease user mode
    networking hands out identically on every boot

## [1.5.0] - 2026-08-28
### Changed
- NetBSD images download around 45% smaller -- 11.0 x86-64 goes from 497 MiB to
    268 MiB -- which is most of what a NetBSD job spends on setup
    ([#151](https://github.com/cross-platform-actions/action/issues/151))
- Every guest becomes usable sooner, by up to 8 seconds, because the action no
    longer waits on a readiness probe it sent before the guest was listening
- NetBSD guests are logged into without a credential, so no SSH key is generated
    and no resources disk is built to carry one. A custom image supplied through
    `image_url` still gets both, since it may expect them

### Added
- Add support for Haiku R1/beta6
    ([#165](https://github.com/cross-platform-actions/action/issues/165))
- A `variant` input, selecting a named configuration of a platform. Defaults to
    `default`, which boots exactly as before, so no existing workflow changes.
    See [Variants](readme.md#variants-variant)
- The `microvm` variant for NetBSD on `x86-64`, which reaches a usable guest in
    roughly half the time. It is opt-in because it changes the hardware the guest
    sees: the root disk becomes `ld0` rather than `sd0`, there is no PCI bus to
    inspect, and `uname -v` reports a `MICROVM` kernel. Asking for it where it
    cannot be booted is an error, not a slow boot
- Log a breakdown of how long each phase of setting up the VM took, together
    with how long the VM took to become reachable over SSH

### Fixed
- 5-level paging (LA57) is no longer exposed to the guests on x86-64
    ([#158](https://github.com/cross-platform-actions/action/issues/158)).
    FreeBSD 13.0 enables 5-level paging whenever the CPU reports it and panics
    in the trampoline that switches to it, so every job that landed on an Intel
    runner from Ice Lake onwards failed to boot
- STIBP always-on mode is no longer exposed to the guests on x86-64
    ([#158](https://github.com/cross-platform-actions/action/issues/158)). Some
    of the AMD runners report it without the STIBP and IBRS bits that normally
    come with it, which made DragonFly BSD write `IA32_SPEC_CTRL` and take a
    general protection fault while booting

### Security
- The guest's SSH port is only forwarded to the runner's loopback address. It was
    previously bound to every interface, making the guest reachable from anything
    that could reach the runner

## [1.4.0] - 2026-08-10
### Added
- Add support for FreeBSD on RISC-V 64 (`riscv64`) ([#36](https://github.com/cross-platform-actions/action/issues/36))
- Add support for NetBSD on VAX, running on the SIMH simulator
- Add support for NetBSD 11.0 ([#154](https://github.com/cross-platform-actions/action/issues/154))

### Changed
- OpenBSD on ARM64 now boots with the same EDK II UEFI firmware (`uefi.fd`) as
    every other ARM64 guest, instead of a separate Linaro UEFI build. The QEMU
    machine type for OpenBSD on ARM64 is now `virt,acpi=off`, which makes the
    kernel fall back to the device tree instead of hanging during ACPI attach.
    This removes the dependency on the Linaro release server, which no longer
    exists

### Fixed
- Don't log the `Tearing down VM` group when `shutdown_vm` is `false`, since
    the VM is not being torn down in that case
    ([#109](https://github.com/cross-platform-actions/action/issues/109))
- The "Start VM" step could keep running for hours when the VM failed to boot
    ([#158](https://github.com/cross-platform-actions/action/issues/158)).
    Waiting for the VM to become ready is now bounded by an actual wall clock
    timeout, instead of by a number of connection attempts, and a single SSH
    connection attempt is bounded by `ConnectTimeout`.
- The post job step now reports when the console log of the VM is missing or
    empty, instead of silently printing nothing
    ([#158](https://github.com/cross-platform-actions/action/issues/158))
- A reboot of a guest that dies instead of rebooting now fails after roughly
    20 seconds, instead of after 13 minutes. The SSH session that issues the
    reboot is bounded by `ServerAliveInterval`, so it no longer blocks for the
    full TCP retransmission time, and waiting for the VM to come back up is
    given up on as soon as the guest announces a kernel panic on its serial
    console
- Advanced Matrix Extensions (AMX) is no longer exposed to the guests on
    x86-64, so which runner a job happens to get no longer decides whether the
    VM boots
    ([#158](https://github.com/cross-platform-actions/action/issues/158)).
    Kernels released before AMX existed fault as soon as userland starts, which
    affected NetBSD 9.4 and 10.1 and FreeBSD 12.4 on the runners that have it

## [1.3.0] - 2026-06-22
### Added
- Add support for FreeBSD 15.1 ([#153](https://github.com/cross-platform-actions/action/issues/153))
- Add a `--environment-variables` post-flag to the `cpa.sh` custom shell for
    forwarding additional environment variables to the VM on a per-step basis,
    without having to declare them on the `Start VM` step via the
    `environment_variables` input
    ([#145](https://github.com/cross-platform-actions/action/issues/145)):

    ```yaml
    - name: Run a command with extra environment variables
      shell: cpa.sh {0} --environment-variables MY_ENV1 MY_ENV2
      env:
        MY_ENV1: value1
        MY_ENV2: value2
      run: echo "$MY_ENV1 $MY_ENV2"
    ```

## [1.2.0] - 2026-05-30
### Added
- Add support for OpenBSD 7.9 ([#144](https://github.com/cross-platform-actions/action/issues/144))

### Changed
- Updated QEMU to 10.2.3

### Security
- Bump resources to a release that use immutable releases, providing
    integrity verification for downloaded artifacts
    ([#147](https://github.com/cross-platform-actions/action/issues/147))

## [1.1.0] - 2026-05-17
### Added
- Add support for DragonFly BSD ([#19](https://github.com/cross-platform-actions/action/issues/19))
- Add support for MidnightBSD ([#102](https://github.com/cross-platform-actions/action/issues/102))
- Add support for FreeBSD 14.4 ([#122](https://github.com/cross-platform-actions/action/issues/122))
- Add support for OmniOS r151058

- New syntax for multiple steps ([#83](https://github.com/cross-platform-actions/action/issues/83)).
    Instead of invoking the action multiple times it's now possible to use a
    custom shell when running commands:

    ```yaml
    jobs:
      custom-shell:
        runs-on: ubuntu-latest
        defaults:
          run:
            shell: cpa.sh {0}

        steps:
          - name: Start VM
            uses: cross-platform-actions/action@master
            with:
              operating_system: freebsd
              architecture: x86-64
              version: '15.0'

          - name: Run command using custom shell
            run: '[ "`uname`" = FreeBSD ]'
    ```

    Each custom-shell step automatically synchronizes files in both
    directions: runner-to-vm before the step runs and vm-to-runner after.
    Pass `--sync-files DIRECTION` after the file argument to change this
    (`both` (default), `none` (skip sync), `runner-to-vm`, or
    `vm-to-runner`), or use `cpa.sh --sync-files` standalone to sync on
    demand without running a command:

    ```yaml
    - name: Sync files from runner to VM
      run: cpa.sh --sync-files runner-to-vm
    ```

- Reboot mode for rebooting the VM and waiting for it to come back up
    ([#103](https://github.com/cross-platform-actions/action/issues/103),
    [#118](https://github.com/cross-platform-actions/action/issues/118)).
    `cpa.sh --reboot` issues the reboot and blocks until the VM is reachable
    again:

    ```yaml
    - name: Reboot VM
      run: cpa.sh --reboot
    ```

### Security
- Bump builders to releases that use immutable releases, providing
    integrity verification for downloaded artifacts
    ([#140](https://github.com/cross-platform-actions/action/issues/140))

### Deprecated
- The `run` input parameter has been deprecated and is now optional. Use the
    custom shell (`shell: cpa.sh {0}`) in subsequent steps to run commands in
    the virtual machine instead.

- The `shutdown_vm` input parameter has been deprecated and will be removed
    in a future release. There is no replacement. When unset, it now defaults
    to `true` if the `run` parameter is provided (preserving the legacy
    behavior) and `false` otherwise (so the VM stays alive across subsequent
    custom-shell steps without needing to specify it).

## [1.0.0] - 2026-04-12
### Fixed
- Fix #108: Fix file ownership on Haiku after rsync, resolving git
    `safe.directory` errors

### Changed
- **Breaking**: Update the requirement of Node for running this action from
    version 20 to 24.

### Removed
- **Breaking**: Remove support for running on macOS runners. Only Linux runners
    (e.g. `ubuntu-latest`) are now supported. This was deprecated in v0.25.0.
- **Breaking**: Remove the Xhyve hypervisor and the `hypervisor` input
    parameter. QEMU is now the only supported hypervisor. These were deprecated
    in v0.25.0.

## [0.32.0] - 2025-12-21
### Added
- Add support for OmniOS

## [0.31.0] - 2025-12-15
### Added
- Add support for FreeBSD 15.0 ([#114](https://github.com/cross-platform-actions/action/issues/114))

### Fixed
- Fix empty hostname ([#113](https://github.com/cross-platform-actions/action/issues/113))

## [0.30.0] - 2025-11-04
### Added
- Document how to report a security vulnerability
- Add support for OpenBSD 7.8 ([#112](https://github.com/cross-platform-actions/action/issues/112))

### Security
- Fix potential code injection in the GitHub release workflow ([#GHSA-928q-63gf-mc2x](https://github.com/cross-platform-actions/action/security/advisories/GHSA-928q-63gf-mc2x))

## [0.29.0] - 2025-07-22
### Added
- Add support for FreeBSD 14.3 ([#106](https://github.com/cross-platform-actions/action/issues/106), [freebsd-builder#9](https://github.com/cross-platform-actions/freebsd-builder/pull/9))

### Fixed
- Fix file sync on Haiku ([#104](https://github.com/cross-platform-actions/action/issues/104))

## [0.28.0] - 2025-05-19
### Added
- Add support for FreeBSD 13.5 ([#99](https://github.com/cross-platform-actions/action/issues/99))
- Add support for OpenBSD 7.7 ([openbsd-builder#21](https://github.com/cross-platform-actions/openbsd-builder/pull/21))
- Add support for Haiku ([#30](https://github.com/cross-platform-actions/action/issues/30))

## [0.27.0] - 2025-01-22
### Added
- Add support for NetBSD 10.1 ([#95](https://github.com/cross-platform-actions/action/issues/95))

## [0.26.0] - 2024-04-12
### Added
- Add support for FreeBSD 13.4
- Add support for OpenBSD 7.6 ([openbsd-builder#20](https://github.com/cross-platform-actions/openbsd-builder/issues/20))
- Add support for FreeBSD 14.2

## [0.25.0] - 2024-07-11
### Added
- Add support for NetBSD 9.4
- Add support for FreeBSD 14.1

### Deprecated
- Support for macOS runners has been deprecated and will be removed in a future
    release. The reason for using macOS runners in the past has been because of
    the support for hardware accelerated nested virtualization using the
    Hypervisor framework. Since the creation of this action, the Ubuntu runners
    have been upgraded with better performance and added support for hardware
    accelerated nested virtualization using KVM. QEMU is also more stable when
    using KVM compared to the Hypervisor framework. Please use the
    `ubuntu-latest` runner instead.

- The Xhyve hypervisor has been deprecated and will be removed in a future
    release. QEMU will be the only available hypervisor. The reason being
    maintenance of the Xhyve hypervisor seemed to have stopped. It's also
    starting to become next to impossible to build on later versions of macOS.
    Please switch to the QEMU hypervisor by switching to the `ubuntu-latest`
    runner.

- The `hypervisor` input parameter has been deprecated will be removed in a
    future release. The reason being support for the Xhyve hypervisor has been
    deprecated, making this input parameter redundant. Please remove the use of
    the `hypervisor` input parameter and switch to the `ubuntu-latest` runner.

## [0.24.0] - 2024-04-12
### Added
- Add support for FreeBSD 13.3
- Add support for NetBSD 10.0
- Add support for NetBSD ARM64 ([#55](https://github.com/cross-platform-actions/action/issues/55))
- Add support for OpenBSD 7.5 ([openbsd-builder#16](https://github.com/cross-platform-actions/openbsd-builder/issues/16))

## [0.23.0] - 2024-02-18
### Added
- Add support for FreeBSD 14.0 ([#74](https://github.com/cross-platform-actions/action/issues/74))
- Add post run step that prints the VM output
- Support hardware accelerated virtualization on Linux runners ([#47](https://github.com/cross-platform-actions/action/issues/47))

### Fixed
- OpenBSD VM fails during "Initializing VM" with QEMU on macOS ([#73](https://github.com/cross-platform-actions/action/issues/73))
- Use same options for rsync in both directions ([#76](https://github.com/cross-platform-actions/action/issues/76))

### Changed
- Update qemu to 8.2.0 for CVTPS2PD fix ([#78](https://github.com/cross-platform-actions/action/issues/78))

## [0.22.0] - 2023-12-27
### Added
- Added support for using the action in multiple steps in the same job ([#26](https://github.com/cross-platform-actions/action/issues/26)).
    All the inputs need to be the same for all steps, except for the following
    inputs: `sync_files`, `shutdown_vm` and `run`.

- Added support for specifying that the VM should not shutdown after the action
    has run. This adds a new input parameter: `shutdown_vm`. When set to `false`,
    this will hopefully mitigate very frequent freezing of VM during teardown ([#61](https://github.com/cross-platform-actions/action/issues/61), [#72](https://github.com/cross-platform-actions/action/issues/72)).

### Changed
- Always terminate VM instead of shutting down. This is more efficient and this
    will hopefully mitigate very frequent freezing of VM during teardown
    ([#61](https://github.com/cross-platform-actions/action/issues/61),
    [#72](https://github.com/cross-platform-actions/action/issues/72)).

- Use `unsafe` as the cache mode for QEMU disks. This should improve performance ([#67](https://github.com/cross-platform-actions/action/issues/67)).

## [0.21.1] - 2023-11-03
### Fixed
- FreeBSD jobs occasionally fail when ejecting the disk ([#64](https://github.com/cross-platform-actions/action/issues/64))

## [0.21.0] - 2023-10-26
### Added
- Add support for OpenBSD 7.4 ([openbsd-builder#15](https://github.com/cross-platform-actions/openbsd-builder/issues/15))

## [0.20.0] - 2023-10-24
### Added
- Add support for disabling file syncing ([#65](https://github.com/cross-platform-actions/action/issues/65)).
    This adds a new input parameter, `sync_files`. It allows to specify
    which directions files should be synced. From the runner to the VM,
    from the VM to the runner, both or none.

## [0.19.1] - 2023-10-07
### Fixed
- NetBSD - VM doesn't start ([#62](https://github.com/cross-platform-actions/action/issues/62))

## [0.19.0] - 2023-08-17
### Changed
- VMs running via QEMU only expose SSE and SSE2 CPU features ([#60](https://github.com/cross-platform-actions/action/issues/60)).
    This changes the machine to `q35` and the cpu to `max`, for x86-64 using
    the QEMU hypervisor. This adds more CPU features like AVX and AVX2.

## [0.18.0] - 2023-08-04
### Added
- Add support for custom image URLs ([#13](https://github.com/cross-platform-actions/action/pull/13))
- Add architecture alias for x86-64: x64 ([#58](https://github.com/cross-platform-actions/action/issues/58))

## [0.17.0] - 2023-07-25
### Changed
- Bump QEMU to 8.0.3 ([resources#3](https://github.com/cross-platform-actions/resources/pull/4))

## [0.16.0] - 2023-07-21
### Added
- Add support for FreeBSD ARM64 ([#55](https://github.com/cross-platform-actions/action/issues/55))

## [0.15.0] - 2023-06-12
### Changed
- Bump QEMU to 8.0.2 ([resources#3](https://github.com/cross-platform-actions/resources/pull/3))

## [0.14.0] - 2023-04-31
### Added
- Add support for NetBSD 9.3 ([#53](https://github.com/cross-platform-actions/action/issues/53))

## [0.13.0] - 2023-04-28
### Added
- Add support for FreeBSD 13.2 ([freebsd-builder#3](https://github.com/cross-platform-actions/freebsd-builder/pull/3))

## [0.12.0] - 2023-04-15
### Added
- Add support for OpenBSD 7.3

## [0.11.0] - 2023-04-03
### Added
- Add support for selecting hypervisor ([#50](https://github.com/cross-platform-actions/action/issues/50))
- Add support for NetBSD on macOS runners ([#28](https://github.com/cross-platform-actions/action/issues/28))
- Support for configuring memory ([#16](https://github.com/cross-platform-actions/action/issues/16))
- Support for configuring CPU core count ([#16](https://github.com/cross-platform-actions/action/issues/17))

### Changed
- Use output groups to hide all output except the run command
    (No output is removed, just hidden by default) ([#49](https://github.com/cross-platform-actions/action/issues/49))
- Remove support for IPv6 for NetBSD ([#46](https://github.com/cross-platform-actions/action/issues/46))
- Increased default memory to 13GB on macOS runner and to 6GB on Linux runners ([#16](https://github.com/cross-platform-actions/action/issues/16))
- Increased default CPU core count to 3 on macOS runner and to 2 on Linux runners ([#16](https://github.com/cross-platform-actions/action/issues/17))
- Changed from two CPU sockets to one CPU socket ([#16](https://github.com/cross-platform-actions/action/issues/17))

### Fixed
- NetBSD - very slow network ([#46](https://github.com/cross-platform-actions/action/issues/46))
- Action doesn't terminate when command fails ([#21](https://github.com/cross-platform-actions/action/issues/21))

## [0.10.0] - 2023-01-24
### Added
- Bundle all X11 sets for NetBSD ([netbsd-builder#3](https://github.com/cross-platform-actions/netbsd-builder/issues/3))

## [0.9.0] - 2023-01-16
### Added
- Add support for FreeBSD 13.1
- Add support for FreeBSD 12.4

## [0.8.0] - 2023-01-13
### Added
- Add support for OpenBSD 7.2 ([openbsd-builder#13](https://github.com/cross-platform-actions/openbsd-builder/issues/13))

### Changed
- Bump QEMU to 7.2

## [0.7.0] - 2022-12-25
### Added
- Add support for OpenBSD ARM64
- Add support for running on macOS 12 hosts

### Changed
- Run action using Node 16. This fixes a deprecation message
- Strip resource binaries to reduce space

### Fixed
- Error in /home/runner/.ssh/config ([#14](https://github.com/cross-platform-actions/action/issues/14))

## [0.6.2] - 2022-07-06
### Fixed
- v0.6.1 only works if debug mode is enabled ([#12](https://github.com/cross-platform-actions/action/issues/12))

## [0.6.1] - 2022-07-03
### Changed
- Only print files synced in debug mode ([#11](https://github.com/cross-platform-actions/action/issues/11))

## [0.6.0] - 2022-06-14
### Added
- Add support for OpenBSD 7.1 ([openbsd-builder#9](https://github.com/cross-platform-actions/openbsd-builder/pull/9))

## [0.5.0] - 2022-05-31
### Added
- Add support for running OpenBSD on Linux ([#9](https://github.com/cross-platform-actions/action/issues/9))

## [0.4.0] - 2022-05-10
### Added
- Add support for running FreeBSD on Linux ([#8](https://github.com/cross-platform-actions/action/issues/8))

## [0.3.1] - 2021-12-06
### Fixed
- Missing QEMU dependency glib ([#5](https://github.com/cross-platform-actions/action/issues/5))

## [0.3.0] - 2021-11-13
### Added
- Added support for NetBSD ([#1](https://github.com/cross-platform-actions/action/issues/1))

## [0.2.0] - 2021-09-04
### Added
- Added support for FreeBSD 13.0
- Added support for OpenBSD 6.9

## [0.0.2] - 2021-06-22
### Added
- Added branding to the GitHub action in the marketplace

## [0.0.1] - 2021-06-02
### Added
- Initial release

[Unreleased]: https://github.com/cross-platform-actions/action/compare/v1.9.0...HEAD

[1.9.0]: https://github.com/cross-platform-actions/action/compare/v1.8.0...v1.9.0

[1.8.0]: https://github.com/cross-platform-actions/action/compare/v1.7.0...v1.8.0

[1.7.0]: https://github.com/cross-platform-actions/action/compare/v1.6.0...v1.7.0

[1.6.0]: https://github.com/cross-platform-actions/action/compare/v1.5.0...v1.6.0

[1.5.0]: https://github.com/cross-platform-actions/action/compare/v1.4.0...v1.5.0

[1.4.0]: https://github.com/cross-platform-actions/action/compare/v1.3.0...v1.4.0

[1.3.0]: https://github.com/cross-platform-actions/action/compare/v1.2.0...v1.3.0

[1.2.0]: https://github.com/cross-platform-actions/action/compare/v1.1.0...v1.2.0

[1.1.0]: https://github.com/cross-platform-actions/action/compare/v1.0.0...v1.1.0

[1.0.0]: https://github.com/cross-platform-actions/action/compare/v0.32.0...v1.0.0

[0.32.0]: https://github.com/cross-platform-actions/action/compare/v0.31.0...v0.32.0
[0.31.0]: https://github.com/cross-platform-actions/action/compare/v0.30.0...v0.31.0
[0.30.0]: https://github.com/cross-platform-actions/action/compare/v0.29.0...v0.30.0
[0.29.0]: https://github.com/cross-platform-actions/action/compare/v0.28.0...v0.29.0
[0.28.0]: https://github.com/cross-platform-actions/action/compare/v0.27.0...v0.28.0
[0.27.0]: https://github.com/cross-platform-actions/action/compare/v0.26.0...v0.27.0
[0.26.0]: https://github.com/cross-platform-actions/action/compare/v0.25.0...v0.26.0
[0.25.0]: https://github.com/cross-platform-actions/action/compare/v0.24.0...v0.25.0
[0.24.0]: https://github.com/cross-platform-actions/action/compare/v0.23.0...v0.24.0
[0.23.0]: https://github.com/cross-platform-actions/action/compare/v0.22.0...v0.23.0
[0.22.0]: https://github.com/cross-platform-actions/action/compare/v0.21.1...v0.22.0
[0.21.1]: https://github.com/cross-platform-actions/action/compare/v0.21.0...v0.21.1
[0.21.0]: https://github.com/cross-platform-actions/action/compare/v0.20.0...v0.21.0
[0.20.0]: https://github.com/cross-platform-actions/action/compare/v0.19.1...v0.20.0
[0.19.1]: https://github.com/cross-platform-actions/action/compare/v0.19.0...v0.19.1
[0.19.0]: https://github.com/cross-platform-actions/action/compare/v0.18.0...v0.19.0
[0.18.0]: https://github.com/cross-platform-actions/action/compare/v0.17.0...v0.18.0
[0.17.0]: https://github.com/cross-platform-actions/action/compare/v0.16.0...v0.17.0
[0.16.0]: https://github.com/cross-platform-actions/action/compare/v0.15.0...v0.16.0
[0.15.0]: https://github.com/cross-platform-actions/action/compare/v0.14.0...v0.15.0
[0.14.0]: https://github.com/cross-platform-actions/action/compare/v0.13.0...v0.14.0
[0.13.0]: https://github.com/cross-platform-actions/action/compare/v0.12.0...v0.13.0
[0.12.0]: https://github.com/cross-platform-actions/action/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/cross-platform-actions/action/compare/v0.10.0...v0.11.0
[0.10.0]: https://github.com/cross-platform-actions/action/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/cross-platform-actions/action/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/cross-platform-actions/action/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/cross-platform-actions/action/compare/v0.6.0...v0.7.0
[0.6.2]: https://github.com/cross-platform-actions/action/compare/v0.6.1...v0.6.2
[0.6.1]: https://github.com/cross-platform-actions/action/compare/v0.6.0...v0.6.1
[0.6.0]: https://github.com/cross-platform-actions/action/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/cross-platform-actions/action/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/cross-platform-actions/action/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/cross-platform-actions/action/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/cross-platform-actions/action/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/cross-platform-actions/action/compare/v0.0.2...v0.2.0
[0.0.2]: https://github.com/cross-platform-actions/action/compare/v0.0.1...v0.0.2
[0.0.1]: https://github.com/cross-platform-actions/action/releases/tag/v0.0.1
