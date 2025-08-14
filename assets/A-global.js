/************************************************************************************

* UTILITY FUNCTIONS

*************************************************************************************/
class SectionId {
	static #separator = '__'

	// for a qualified section id (e.g. 'template--22224696705326__main'), return just the section id (e.g. 'template--22224696705326')
	static parseId(qualifiedSectionId) {
		return qualifiedSectionId.split(SectionId.#separator)[0]
	}

	// for a qualified section id (e.g. 'template--22224696705326__main'), return just the section name (e.g. 'main')
	static parseSectionName(qualifiedSectionId) {
		return qualifiedSectionId.split(SectionId.#separator)[1]
	}

	// for a section id (e.g. 'template--22224696705326') and a section name (e.g. 'recommended-products'), return a qualified section id (e.g. 'template--22224696705326__recommended-products')
	static getIdForSection(sectionId, sectionName) {
		return `${sectionId}${SectionId.#separator}${sectionName}`
	}
}

class HTMLUpdateUtility {
	/**
	 * Used to swap an HTML node with a new node.
	 * The new node is inserted as a previous sibling to the old node, the old node is hidden, and then the old node is removed.
	 *
	 * The function currently uses a double buffer approach, but this should be replaced by a view transition once it is more widely supported https://developer.mozilla.org/en-US/docs/Web/API/View_Transitions_API
	 */
	static viewTransition(oldNode, newContent, preProcessCallbacks = [], postProcessCallbacks = []) {
		preProcessCallbacks?.forEach((callback) => callback(newContent))

		const newNodeWrapper = document.createElement('div')
		HTMLUpdateUtility.setInnerHTML(newNodeWrapper, newContent.outerHTML)
		const newNode = newNodeWrapper.firstChild

		// dedupe IDs
		const uniqueKey = Date.now()
		oldNode.querySelectorAll('[id], [form]').forEach((element) => {
			element.id && (element.id = `${element.id}-${uniqueKey}`)
			element.form && element.setAttribute('form', `${element.form.getAttribute('id')}-${uniqueKey}`)
		})

		oldNode.parentNode.insertBefore(newNode, oldNode)
		oldNode.style.display = 'none'

		postProcessCallbacks?.forEach((callback) => callback(newNode))

		setTimeout(() => oldNode.remove(), 500)
	}

	// Sets inner HTML and reinjects the script tags to allow execution. By default, scripts are disabled when using element.innerHTML.
	static setInnerHTML(element, html) {
		element.innerHTML = html
		element.querySelectorAll('script').forEach((oldScriptTag) => {
			const newScriptTag = document.createElement('script')
			Array.from(oldScriptTag.attributes).forEach((attribute) => {
				newScriptTag.setAttribute(attribute.name, attribute.value)
			})
			newScriptTag.appendChild(document.createTextNode(oldScriptTag.innerHTML))
			oldScriptTag.parentNode.replaceChild(newScriptTag, oldScriptTag)
		})
	}
}

function l_getFocusableElements(container) {
	return Array.from(
		container.querySelectorAll(
			"summary, a[href], button:enabled, [tabindex]:not([tabindex^='-']), [draggable], area, input:not([type=hidden]):enabled, select:enabled, textarea:enabled, object, iframe"
		)
	).filter((element) => !element.closest('[aria-hidden="true"]'))
}

function l_disableFocusableElements(container) {
	const focusableElements = l_getFocusableElements(container)
	focusableElements.forEach((element) => {
		element.setAttribute('tabindex', '-1')
		element.setAttribute('aria-disabled', 'true')
	})
}

function l_enableFocusableElements(container) {
	const focusableElements = l_getFocusableElements(container)

	focusableElements.forEach((element) => {
		element.removeAttribute('tabindex')
		element.removeAttribute('aria-disabled')
	})
}

function l_throttle(fn, delay) {
	let lastCall = 0

	return function (...args) {
		const now = new Date().getTime()
		if (now - lastCall < delay) {
			return
		}
		lastCall = now

		return fn(...args)
	}
}

function l_addEventDelegate({
	context = document.documentElement,
	event = 'click',
	selector,
	handler,
	capture = false,
}) {
	const listener = function (e) {
		// loop parent nodes from the target to the delegation node
		for (let target = e.target; target && target !== this; target = target.parentNode) {
			if (target.matches(selector)) {
				handler.call(target, e, target)
				break
			}
		}
	}
	context.addEventListener(event, listener, capture)
	return () => {
		context.removeEventListener(event, listener, capture)
	}
}

function l_debounce(fn, wait) {
	let t

	return (...args) => {
		clearTimeout(t)
		t = setTimeout(() => fn.apply(this, args), wait)
	}
}

function l_fetchConfig(type = 'json') {
	return {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', Accept: `application/${type}` },
	}
}

function l_getSectionDOM(html, selector = '.shopify-section') {
	return new DOMParser().parseFromString(html, 'text/html').querySelector(selector)
}

function l_updateHeaderCSSVariables() {
	var headerSection = headerSection || document.querySelector('.section-header')
	var announcementBarSection = announcementBarSection || document.querySelector('.section-announcement-bar')

	document.documentElement.style.setProperty('--l-viewport-height', `${visualViewport?.height ?? window.innerHeight}px`)
	document.documentElement.style.setProperty('--l-header-height', `${headerSection?.scrollHeight || 0}px`)
	document.documentElement.style.setProperty(
		'--l-announcement-bar-height',
		`${announcementBarSection?.scrollHeight || 0}px`
	)
}

const trapFocusHandlers = {}

function l_trapFocus(container, defaultElementToFocus) {
	const elements = l_getFocusableElements(container)
	const first = elements[0]
	const last = elements[elements.length - 1]
	const elementToFocus = defaultElementToFocus || first

	l_removeTrapFocus()

	trapFocusHandlers.focusin = (event) => {
		if (event.target !== container && event.target !== last && event.target !== first) return

		document.addEventListener('keydown', trapFocusHandlers.keydown)
	}

	trapFocusHandlers.focusout = function () {
		document.removeEventListener('keydown', trapFocusHandlers.keydown)
	}

	trapFocusHandlers.keydown = function (event) {
		if (event.code.toUpperCase() !== 'TAB') return // If not TAB key
		// On the last focusable element and tab forward, focus the first element.
		if (event.target === last && !event.shiftKey) {
			event.preventDefault()
			first.focus()
		}

		//  On the first focusable element and tab backward, focus the last element.
		if ((event.target === container || event.target === first) && event.shiftKey) {
			event.preventDefault()
			last.focus()
		}
	}

	document.addEventListener('focusout', trapFocusHandlers.focusout)
	document.addEventListener('focusin', trapFocusHandlers.focusin)

	elementToFocus.focus()

	if (
		elementToFocus.tagName === 'INPUT' &&
		['search', 'text', 'email', 'url'].includes(elementToFocus.type) &&
		elementToFocus.value
	) {
		elementToFocus.setSelectionRange(0, elementToFocus.value.length)
	}
}

function l_removeTrapFocus(elementToFocus = null) {
	document.removeEventListener('focusin', trapFocusHandlers.focusin)
	document.removeEventListener('focusout', trapFocusHandlers.focusout)
	document.removeEventListener('keydown', trapFocusHandlers.keydown)

	if (elementToFocus) elementToFocus.focus()
}

function l_pauseAllMedia() {
	document.querySelectorAll('.js-youtube').forEach((video) => {
		video.contentWindow.postMessage('{"event":"command","func":"' + 'pauseVideo' + '","args":""}', '*')
	})
	document.querySelectorAll('.js-vimeo').forEach((video) => {
		video.contentWindow.postMessage('{"method":"pause"}', '*')
	})
	document.querySelectorAll('video').forEach((video) => video.pause())
	document.querySelectorAll('product-model').forEach((model) => {
		if (model.modelViewerUI) model.modelViewerUI.pause()
	})
	document.querySelectorAll('l-media-video').forEach((video) => {
		video.player.pause()
	})
}

function l_formatMoney(cents, format = '') {
	let value = ''
	const placeholderRegex = /\{\{\s*(\w+)\s*\}\}/
	const formatString = format || theme.money_format || '${{amount}}'

	if (typeof cents == 'string') {
		cents = cents.replace('.', '')
	}

	function defaultOption(opt, def) {
		return typeof opt == 'undefined' ? def : opt
	}

	function formatWithDelimiters(number, precision, thousands, decimal) {
		precision = defaultOption(precision, 2)
		thousands = defaultOption(thousands, ',')
		decimal = defaultOption(decimal, '.')

		if (isNaN(number) || number == null) {
			return 0
		}

		number = (number / 100.0).toFixed(precision)

		var parts = number.split('.'),
			dollars = parts[0].replace(/(\d)(?=(\d\d\d)+(?!\d))/g, '$1' + thousands),
			cents = parts[1] ? decimal + parts[1] : ''

		return dollars + cents
	}

	switch (formatString.match(placeholderRegex)[1]) {
		case 'amount':
			value = formatWithDelimiters(cents, 2)
			break
		case 'amount_no_decimals':
			value = formatWithDelimiters(cents, 0, ' ', '.')
			break
		case 'amount_with_comma_separator':
			value = formatWithDelimiters(cents, 2, '.', '.')
			break
		case 'amount_no_decimals_with_comma_separator':
			value = formatWithDelimiters(cents, 0, '.', '.')
			break
	}

	return formatString.replace(placeholderRegex, value)
}

function l_lockBodyScroll(elementName) {
	document.documentElement.classList.add('js-block-page')

	if (elementName) {
		document.documentElement.classList.add(`js-block-page-${elementName}`)
	}
}

function l_unLockBodyScroll(elementName) {
	if (elementName) {
		document.documentElement.classList.remove(`js-block-page-${elementName}`)

		const isExistAnotherBlockedClass = Array.from(document.documentElement.classList).some((cls) =>
			cls.startsWith('js-block-page-')
		)

		!isExistAnotherBlockedClass && document.documentElement.classList.remove('js-block-page')
	} else {
		document.documentElement.classList.remove('js-block-page')
	}
}

function l_setupVariablesBeforeOpenModal() {
	const announcementBarSection = document.getElementById('announcementBar')
	const headerSection = document.getElementById('header')

	document.documentElement.style.setProperty('--l-viewport-height', `${visualViewport?.height ?? window.innerHeight}px`)
	document.documentElement.style.setProperty('--l-header-height', `${headerSection?.offsetHeight || 0}px`)
	document.documentElement.style.setProperty(
		'--l-announcement-bar-height',
		`${announcementBarSection?.offsetHeight || 0}px`
	)
}

function l_isElementInViewport(el) {
	const rect = el.getBoundingClientRect()
	return (
		rect.top >= 0 &&
		rect.left >= 0 &&
		rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
		rect.right <= (window.innerWidth || document.documentElement.clientWidth)
	)
}

const L_ATC = {
	cartDrawer: null,
	handleConfigWithFormEl(formEl) {
		const config = l_fetchConfig('javascript')
		config.headers['X-Requested-With'] = 'XMLHttpRequest'
		delete config.headers['Content-Type']

		const formData = new FormData(formEl)

		config.body = formData

		return config
	},
	handleConfigWithVariantId(addingData) {
		// Setup config object
		const config = l_fetchConfig('javascript')
		config.headers['X-Requested-With'] = 'XMLHttpRequest'
		delete config.headers['Content-Type']

		// Setup form data
		const formData = new FormData()

		addingData.forEach((item, index0) => {
			formData.append(`items[${index0}][quantity]`, item.quantity)
			formData.append(`items[${index0}][id]`, item.id)
		})

		// Insert formData into config
		config.body = formData

		return config
	},
	addToCart(config, id = '234na08fa3') {
		return fetch(window.theme.routes.cart_add_url, config)
			.then((response) => response.json())
			.then((response) => {
				// ATC: Handle error case
				if (response.status) {
					document.dispatchEvent(new CustomEvent('l:cart:error', { detail: { id, description: response.description } }))

					return
				}

				// Redirect to cart page if cart-drawer equal to null
				if (!this.cartDrawer) this.cartDrawer = document.getElementById('CartDrawer')
				if (!this.cartDrawer) {
					// window.location = window.theme.routes.cart_url

					return
				}

				// Publish added to cart event
				document.dispatchEvent(new CustomEvent('l:cart:updated', { bubbles: true, detail: { id, response } }))
			})
			.catch((error) => {
				console.error(error)
			})
	},
}

/************************************************************************************

* GENERAL COMPONENTS

*************************************************************************************/

/********************

* [COMPONENT]: l-collapsible-tab

*********************/

class LTACollapsibleTab extends HTMLElement {
	constructor() {
		super()
	}

	connectedCallback() {
		// Elements
		this.trigger = this.querySelector('[data-trigger]')
		this.content = this.querySelector('[data-content]')

		// Data
		this.expandedClass = 'is-expanded'
		this.collapsedClass = 'is-collapsed'
		this.collapsedHeight = '0px'
		this.oneAtATime = true
		this.isScrollIntoView = this.dataset.scrollIntoView === 'true'

		this.transitionendEvent = this.transitionendEventName()

		// Setup default behavior / data
		this.dataset.oneOpen === 'false' && (this.oneAtATime = false)

		if (this.getAttribute('open') === 'true') {
			this.selected = true
			this.classList.add(this.expandedClass)
			this.setExpandedAria()
		} else {
			this.content.style.height = this.collapsedHeight
			this.classList.add(this.collapsedClass)
			this.setCollapsedAria()
			l_disableFocusableElements(this.content)
		}

		this.content.removeAttribute('hidden')

		// Events
		this.trigger.addEventListener('click', (e) => this.toggle(e))
	}

	toggle(e) {
		e.preventDefault()

		this.selected ? this.close() : this.open()

		/* Close another tab and open only the current tab. */
		if (this.selected && this.oneAtATime) {
			const tabsContainer = this.closest('[data-collapsible-wrapper]')
			const collapsibleTabs = tabsContainer?.querySelectorAll('l-collapsible-tab')

			collapsibleTabs?.length &&
				collapsibleTabs.forEach((tab) => {
					tab !== this && tab.selected && tabsContainer !== tab && tab.close()
				})
		}
	}

	open() {
		this.selected = true
		this.expand()
		this.setAttribute('open', true)
		l_enableFocusableElements(this.content)
	}

	close() {
		this.selected = false
		this.collapse()
		this.removeAttribute('open')
		l_disableFocusableElements(this.content)
	}

	expand() {
		const onTransitionEnd = ((event) => {
			if (event.target === this.content) {
				this.content.removeEventListener(this.transitionendEvent, onTransitionEnd)

				this.isOpen &&
					requestAnimationFrame(() => {
						this.content.style.transition = '0'
						this.content.style.height = 'auto'

						requestAnimationFrame(() => {
							this.content.style.height = null
							this.content.style.transition = null
							this.setExpandedAria()
						})
					})
			}
		}).bind(this)

		this.content.addEventListener(this.transitionendEvent, onTransitionEnd)
		this.isOpen = true
		this.classList.add(this.expandedClass)
		this.classList.remove(this.collapsedClass)
		this.content.style.height = this.content.scrollHeight + 'px'
	}

	collapse() {
		const onTransitionEnd = ((event) => {
			if (event.target === this.content) {
				this.content.removeEventListener(this.transitionendEvent, onTransitionEnd)

				if (!this.isOpen) {
					this.setCollapsedAria()
					this.classList.add(this.collapsedClass)
				}
			}
		}).bind(this)

		this.content.addEventListener(this.transitionendEvent, onTransitionEnd)
		this.isOpen = false
		this.classList.remove(this.expandedClass)

		requestAnimationFrame(() => {
			this.content.style.transition = '0'
			this.content.style.height = this.content.scrollHeight + 'px'

			requestAnimationFrame(() => {
				this.content.style.transition = null
				this.content.style.height = this.collapsedHeight
			})
		})

		if (this.isScrollIntoView) {
			l_debounce(() => {
				this.scrollIntoView({ behavior: 'smooth', block: 'center' })
			}, 400)()
		}
	}

	destroy() {
		this.trigger && this.trigger.removeEventListener('click', (e) => this.toggle(e))
		this.content && this.content.removeAttribute('aria-hidden')
		this.content && (this.content.style.height = 'auto')

		this.classList.remove(this.expandedClass, this.collapsedClass)
		this.removeAttribute('open')
	}

	transitionendEventName() {
		let eventName,
			testElement = document.createElement('div'),
			eventNames = {
				transition: 'transitionend',
				OTransition: 'otransitionend',
				MozTransition: 'transitionend',
				WebkitTransition: 'webkitTransitionEnd',
			}

		for (eventName in eventNames) {
			if (eventNames.hasOwnProperty(eventName) && testElement.style[eventName] !== false) {
				return eventNames[eventName]
			}
		}
	}

	setExpandedAria() {
		this.trigger.setAttribute('aria-expanded', 'true')
		this.content.removeAttribute('aria-hidden')
		this.content.removeAttribute('tabindex')
	}

	setCollapsedAria() {
		this.trigger.setAttribute('aria-expanded', 'false')
		this.content.setAttribute('aria-hidden', 'true')
		this.content.setAttribute('tabindex', '-1')
	}
}

customElements.define('l-collapsible-tab', LTACollapsibleTab)

/********************

* [COMPONENT]: l-drawer

*********************/
class LTADrawer extends HTMLElement {
	constructor() {
		super()
	}

	connectedCallback() {
		this.setupDrawer()
	}

	setupDrawer() {
		// Elements
		this.triggerEls = document.querySelectorAll(this.dataset.triggerSelector)
		this.closeBtnEls = this.querySelectorAll('[data-close]')
		this.drawerInnerEl = this.querySelector('[data-drawer-inner]')
		this.triggerEl = null

		// Data
		this.modalName = this.dataset.modalName || 'drawer'

		// Open events
		this.triggerEls.forEach((triggerEl) => {
			triggerEl.addEventListener('click', () => {
				this.drawer_open(triggerEl)
			})
		})

		// Close events
		this.closeBtnEls.forEach((closeBtnEl) => {
			closeBtnEl.addEventListener('click', () => {
				this.drawer_close()
			})
		})
	}

	drawer_open(triggerEl) {
		l_setupVariablesBeforeOpenModal()
		l_lockBodyScroll(this.modalName)

		// Open drawer
		this.classList.remove('l-hidden')

		requestAnimationFrame(() => {
			this.classList.add('is-active')
		})

		// Setup focus trap on main content
		if (triggerEl) {
			this.triggerEl = triggerEl
			l_trapFocus(this.drawerInnerEl)
		}

		// Set global events
		window.addEventListener('click', this.drawer_closeOutsideOnClick.bind(this))
		window.addEventListener('keyup', this.drawer_closeOutsideOnEscape.bind(this))
	}

	drawer_close() {
		l_unLockBodyScroll(this.modalName)

		// Close drawer
		this.classList.remove('is-active')

		window.l_debounce(() => {
			this.classList.add('l-hidden')
		}, 400)()

		// Remove focus trap
		if (this.triggerEl) {
			l_removeTrapFocus(this.triggerEl)
			this.triggerEl = null
		}

		// Remove global events
		window.removeEventListener('click', this.drawer_closeOutsideOnClick)
		window.removeEventListener('keyup', this.drawer_closeOutsideOnEscape)
	}

	drawer_closeOutsideOnClick(event) {
		const target = event.target
		const isOutsideClick =
			!this.drawerInnerEl.contains(target) && !Array.from(this.triggerEls).some((el) => el.contains(target))

		if (isOutsideClick) this.drawer_close()
	}

	drawer_closeOutsideOnEscape(event) {
		if (event.code.toUpperCase() === 'ESCAPE') {
			this.drawer_close()
		}
	}
}

customElements.define('l-drawer', LTADrawer)

/************************************************************************************

* HEADER COMPONENTS

*************************************************************************************/

/****************************
 * [COMPONENT]: L-HEADER
 *****************************/

class LTAHeader extends HTMLElement {
	constructor() {
		super()
	}

	connectedCallback() {
		// Elements
		this.cartLinkEls = this.querySelectorAll('[data-cart-link]')

		// Events
		this.handleCartLinkClick()
		this.scrollEvent()

		document.addEventListener('rebuy:cart.change', (event) => {
			const cart = event.detail.cart.cart

			this.cartLinkEls.forEach((cartLinkEl) => {
				const cartCountEl = cartLinkEl.querySelector('[data-cart-count]')

				cartCountEl.classList.toggle('is-active', cart.item_count > 0)
				cartCountEl.innerHTML = cart.item_count
			})
		})
	}

	handleCartLinkClick(event) {
		this.cartLinkEls.forEach((cartLinkEl) => {
			cartLinkEl.addEventListener('click', (event) => {
				event.preventDefault()

				window.Rebuy?.SmartCart?.show?.()
			})
		})
	}

	scrollEvent() {
		const headerHeight = this.offsetHeight

		document.addEventListener(
			'scroll',
			l_debounce(() => {
				console.log({ scrollY: window.scrollY, headerHeight })

				this.parentElement.classList.toggle('is-active', window.scrollY >= headerHeight)
			}, 50)
		)
	}
}

customElements.define('l-header', LTAHeader)

/****************************
 * [COMPONENT]: L-HEADER-DRAWER-MOBILE
 *****************************/

class LTAHeaderMobile extends HTMLElement {
	constructor() {
		super()
	}

	connectedCallback() {
		// Elements
		this.toggleMenuBtnEl = document.getElementById('mobileToggleHamburger')
		this.drawerInnerEl = this.querySelector('[data-inner]')
		this.closeBtnEls = this.querySelectorAll('[data-header-close]')

		// Data
		this.modalName = 'header'

		// Events
		if (this.toggleMenuBtnEl) this.setupEvents()
	}

	setupEvents() {
		this.toggleMenuBtnEl.addEventListener('click', () => {
			const isOpen = this.classList.contains('is-active')

			isOpen ? this.close() : this.open()
		})

		this.closeBtnEls.forEach((closeBtnEl) => {
			closeBtnEl.addEventListener('click', () => {
				this.close()
			})
		})
	}

	open() {
		this.toggleMenuBtnEl.classList.add('is-active')

		l_setupVariablesBeforeOpenModal()
		l_lockBodyScroll(this.modalName)

		this.classList.remove('l-hidden')

		requestAnimationFrame(() => {
			this.classList.add('is-active')
		})

		document.addEventListener('click', this.handleOnClickOutSide.bind(this))
	}

	close() {
		this.toggleMenuBtnEl.classList.remove('is-active')

		l_unLockBodyScroll(this.modalName)

		this.classList.remove('is-active')

		l_debounce(() => {
			this.classList.add('l-hidden')
		}, 400)()

		document.removeEventListener('click', this.handleOnClickOutSide.bind(this))
	}

	handleOnClickOutSide(event) {
		if (!this.drawerInnerEl.contains(event.target) && !this.toggleMenuBtnEl.contains(event.target)) {
			this.close()
		}
	}
}

customElements.define('l-header-drawer-mobile', LTAHeaderMobile)

/****************************
 * [COMPONENT]: L-HEADER-DRAWER-DESKTOP
 *****************************/

class LTAHeaderDesktop extends HTMLElement {
	constructor() {
		super()
	}

	connectedCallback() {
		// Elements
		this.level1ListLinkEl = document.getElementById('headerLv1Links')

		if (!this.level1ListLinkEl) return

		this.menuDrawerEls = this.querySelectorAll('[id^="headerMenuDrawerLv2-"], [id^="headerMenuDrawerLv3-"]')
		this.level1LinkEls = this.level1ListLinkEl.querySelectorAll('[data-lv1-link]')
		this.level2LinkEls = this.querySelectorAll('[data-lv2-link]')
		this.singleLinkEls = this.querySelectorAll('[data-single-link]')

		// Data
		this.modalName = 'headerDesktop'

		// Events (add 1s debounce to prevent flickering)
		l_debounce(() => {
			this.setupLv1MouseOverEvents()
			this.handleOnClickOutSide()
		}, 1000)()
	}

	setupLv1MouseOverEvents() {
		// Setup mouseover events for level 1 links
		this.level1LinkEls.forEach((level1LinkEl) => {
			level1LinkEl.addEventListener('mouseenter', () => {
				const menuHandle = level1LinkEl.dataset.lv1Link

				// Update header variables
				l_setupVariablesBeforeOpenModal()
				l_lockBodyScroll(this.modalName)

				// Update link
				this.level1LinkEls.forEach((level1LinkEl) => {
					level1LinkEl.classList.toggle('is-active', level1LinkEl.dataset.lv1Link === menuHandle)
				})

				// Update drawer menus
				this.menuDrawerEls.forEach((menuDrawerEl) => {
					menuDrawerEl.classList.toggle('is-active', menuDrawerEl.id === `headerMenuDrawerLv2-${menuHandle}`)
				})

				this.classList.add('is-active')
			})
		})

		// Setup mouseout events for level 2 links
		this.level2LinkEls.forEach((level2LinkEl) => {
			level2LinkEl.addEventListener('mouseenter', () => {
				const menuHandle = level2LinkEl.dataset.lv2Link

				// Update drawer menus level 3
				this.menuDrawerEls.forEach((menuDrawerEl) => {
					if (menuDrawerEl.id.startsWith('headerMenuDrawerLv3-')) {
						menuDrawerEl.classList.toggle('is-active', menuDrawerEl.id === `headerMenuDrawerLv3-${menuHandle}`)
					}
				})
			})
		})

		// Remove menu drawer level 3
		this.singleLinkEls.forEach((singleLinkEl) => {
			singleLinkEl.addEventListener('mouseenter', () => {
				this.menuDrawerEls.forEach((el) => {
					if (el.id.startsWith('headerMenuDrawerLv3-')) {
						el.classList.remove('is-active')
					}
				})
			})
		})
	}

	handleOnMouseOut() {
		this.level1ListLinkEl.addEventListener('mouseleave', () => {
			this.level1LinkEls.forEach((el) => el.classList.remove('is-active'))
			this.menuDrawerEls.forEach((el) => el.classList.remove('is-active'))
		})
	}

	handleOnClickOutSide() {
		document.addEventListener('click', (event) => {
			const isClickOutside = ![this.level1ListLinkEl, ...this.menuDrawerEls].some((el) => el.contains(event.target))

			if (isClickOutside) {
				this.classList.remove('is-active')
				this.level1LinkEls.forEach((el) => el.classList.remove('is-active'))
				this.menuDrawerEls.forEach((el) => el.classList.remove('is-active'))
				l_unLockBodyScroll(this.modalName)
			}
		})
	}
}

customElements.define('l-header-drawer-desktop', LTAHeaderDesktop)

/****************************
 * [COMPONENT]: L-CART-COUNT
 *****************************/
class LTACartCount extends HTMLElement {
	constructor() {
		super()
	}

	connectedCallback() {
		// Elements
		this.countLabelEl = this.querySelector('[data-count-label]') || this

		// Events
		document.addEventListener('rebuy:cart.change', (event) => {
			const cart = event.detail.cart.cart

			console.log(cart)

			this.countLabelEl.innerHTML = cart.item_count
		})
	}
}

customElements.define('l-cart-count', LTACartCount)

