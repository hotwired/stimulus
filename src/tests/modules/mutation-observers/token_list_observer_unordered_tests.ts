import { Token, TokenListObserver, TokenListObserverDelegate } from "../../../mutation-observers/token_list_observer"
import { ObserverTestCase } from "../../cases/observer_test_case"

export default class UnorderedTokenListObserverTests extends ObserverTestCase implements TokenListObserverDelegate {
  tokenOrderMatters = false
  attributeName = "data-test"
  fixtureHTML = `<div ${this.attributeName}="one two"></div>`
  observer = new TokenListObserver(this.fixtureElement, this.attributeName, this)

  async "test tokenMatched"() {
    this.assert.deepEqual(this.calls, [
      ["tokenMatched", this.element, this.attributeName, "one"],
      ["tokenMatched", this.element, this.attributeName, "two"],
    ])
  }

  async "test removing the leftmost token only unmatches that token"() {
    this.tokenString = "two"
    await this.nextFrame

    this.assert.deepEqual(this.testCalls, [["tokenUnmatched", this.element, this.attributeName, "one"]])
  }

  async "test inserting a token before another only matches the new token"() {
    this.tokenString = "zero one two"
    await this.nextFrame

    this.assert.deepEqual(this.testCalls, [["tokenMatched", this.element, this.attributeName, "zero"]])
  }

  async "test reordering tokens does not unmatch or match any token"() {
    this.tokenString = "two one"
    await this.nextFrame

    this.assert.deepEqual(this.testCalls, [])
  }

  async "test repeated tokens are matched once"() {
    this.tokenString = "one two one"
    await this.nextFrame
    this.assert.deepEqual(this.testCalls, [])

    this.tokenString = "two two"
    await this.nextFrame
    this.assert.deepEqual(this.testCalls, [["tokenUnmatched", this.element, this.attributeName, "one"]])
  }

  async "test removing the attribute unmatches each token once"() {
    this.tokenString = "one two one"
    await this.nextFrame
    this.element.removeAttribute(this.attributeName)
    await this.nextFrame

    this.assert.deepEqual(this.testCalls, [
      ["tokenUnmatched", this.element, this.attributeName, "one"],
      ["tokenUnmatched", this.element, this.attributeName, "two"],
    ])
  }

  get element(): Element {
    return this.findElement("div")
  }

  set tokenString(value: string) {
    this.element.setAttribute(this.attributeName, value)
  }

  // Token observer delegate

  tokenMatched(token: Token) {
    this.recordCall("tokenMatched", token.element, token.attributeName, token.content)
  }

  tokenUnmatched(token: Token) {
    this.recordCall("tokenUnmatched", token.element, token.attributeName, token.content)
  }
}
